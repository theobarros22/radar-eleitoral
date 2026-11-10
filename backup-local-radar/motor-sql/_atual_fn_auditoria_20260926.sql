 CREATE OR REPLACE FUNCTION public.fn_radar2_midia_auditoria(p_campanha_id uuid, p_data_ini date DEFAULT NULL::date, p_data_fim date DEFAULT NULL::date)                                            +
  RETURNS jsonb                                                                                                                                                                                     +
  LANGUAGE plpgsql                                                                                                                                                                                  +
  STABLE                                                                                                                                                                                            +
 AS $function$                                                                                                                                                                                      +
 DECLARE                                                                                                                                                                                            +
   v_data_ini date := COALESCE(p_data_ini, CURRENT_DATE - INTERVAL '6 days');                                                                                                                       +
   v_data_fim date := COALESCE(p_data_fim, CURRENT_DATE - INTERVAL '1 day');                                                                                                                        +
   v_resultado jsonb;                                                                                                                                                                               +
 BEGIN                                                                                                                                                                                              +
   WITH contas AS (                                                                                                                                                                                 +
     SELECT id AS conta_id                                                                                                                                                                          +
     FROM midia_conta                                                                                                                                                                               +
     WHERE campanha_id = p_campanha_id                                                                                                                                                              +
       AND ativa = true                                                                                                                                                                             +
       AND somente_leitura = true   -- trava deliberada do HANDOFF 0.3; nao remover                                                                                                                 +
   ),                                                                                                                                                                                               +
   agregado AS (                                                                                                                                                                                    +
     SELECT                                                                                                                                                                                         +
       f.campanha_nome AS nome,                                                                                                                                                                     +
       max(f.objetivo)                                   AS objetivo,                                                                                                                               +
       SUM(f.gasto)::numeric(14,2)                       AS gasto,                                                                                                                                  +
       SUM(f.impressoes)                                 AS impressoes,                                                                                                                             +
       SUM(f.cliques)                                    AS cliques,                                                                                                                                +
       -- Bloco de atencao: SOMENTE linhas com medida de play                                                                                                                                       +
       SUM(f.video_plays_3s)                                                AS plays_3s,                                                                                                            +
       SUM(f.impressoes) FILTER (WHERE f.video_plays_3s IS NOT NULL)        AS impressoes_com_play,                                                                                                 +
       SUM(f.gasto)      FILTER (WHERE f.video_plays_3s IS NOT NULL)        AS gasto_com_play,                                                                                                      +
       COUNT(DISTINCT f.data) FILTER (WHERE f.video_plays_3s IS NOT NULL)   AS dias_com_play,                                                                                                       +
       COUNT(DISTINCT f.data)                                               AS dias_na_janela,                                                                                                      +
       MIN(f.data) FILTER (WHERE f.video_plays_3s IS NOT NULL)              AS play_ini,                                                                                                            +
       MAX(f.data) FILTER (WHERE f.video_plays_3s IS NOT NULL)              AS play_fim                                                                                                             +
     FROM midia_fato_dia f                                                                                                                                                                          +
     JOIN contas c ON c.conta_id = f.conta_id                                                                                                                                                       +
     WHERE f.data BETWEEN v_data_ini AND v_data_fim                                                                                                                                                 +
       AND f.grao = 'posicionamento'   -- BUG 4: exclui linhas de backfill agregado                                                                                                                 +
     GROUP BY f.campanha_nome                                                                                                                                                                       +
   ),                                                                                                                                                                                               +
   total AS (                                                                                                                                                                                       +
     SELECT COALESCE(SUM(gasto), 0) AS investimento_total FROM agregado                                                                                                                             +
   ),                                                                                                                                                                                               +
   -- 31: totais exatos (soma/soma). Play so das pecas com medida de video,                                                                                                                         +
   -- mesma regra das linhas (plays > 0 e impressoes com play > 0).                                                                                                                                 +
   totais AS (                                                                                                                                                                                      +
     SELECT                                                                                                                                                                                         +
       COUNT(*)                                        AS n,                                                                                                                                        +
       COALESCE(SUM(gasto), 0)                         AS gasto,                                                                                                                                    +
       SUM(impressoes)                                 AS impressoes,                                                                                                                               +
       SUM(cliques)                                    AS cliques,                                                                                                                                  +
       COUNT(*)            FILTER (WHERE plays_3s > 0 AND impressoes_com_play > 0) AS n_play,                                                                                                       +
       SUM(plays_3s)       FILTER (WHERE plays_3s > 0 AND impressoes_com_play > 0) AS plays,                                                                                                        +
       SUM(impressoes_com_play) FILTER (WHERE plays_3s > 0 AND impressoes_com_play > 0) AS imp_play,                                                                                                +
       SUM(gasto_com_play) FILTER (WHERE plays_3s > 0 AND impressoes_com_play > 0) AS gasto_play                                                                                                    +
     FROM agregado                                                                                                                                                                                  +
   ),                                                                                                                                                                                               +
   campanhas_json AS (                                                                                                                                                                              +
     SELECT jsonb_agg(                                                                                                                                                                              +
       jsonb_build_object(                                                                                                                                                                          +
         'nome',        a.nome,                                                                                                                                                                     +
         'objetivo',    a.objetivo,                                                                                                                                                                 +
         'status',      NULL,                                                                                                                                                                       +
         'gasto',       a.gasto,                                                                                                                                                                    +
         'pctVerba',    CASE WHEN t.investimento_total > 0                                                                                                                                          +
                             THEN ROUND(a.gasto / t.investimento_total * 100, 1) END,                                                                                                               +
         'cpm',         CASE WHEN a.impressoes > 0                                                                                                                                                  +
                             THEN ROUND(a.gasto / a.impressoes * 1000, 2) END,                                                                                                                      +
         'impressoes',  a.impressoes,                                                                                                                                                               +
         'cliques',     a.cliques,                                                                                                                                                                  +
         -- BUG 1 + BUG 3: taxa sobre as impressoes DO MESMO recorte que tem play;                                                                                                                  +
         -- null (nao zero) quando a peca nao tem medida de video                                                                                                                                   +
         'taxaPlay3s',  CASE WHEN a.plays_3s IS NOT NULL                                                                                                                                            +
                              AND a.plays_3s > 0                                                                                                                                                    +
                              AND a.impressoes_com_play > 0                                                                                                                                         +
                             THEN ROUND(a.plays_3s::numeric / a.impressoes_com_play * 100, 1) END,                                                                                                  +
         -- BUG 2: gasto do mesmo recorte que gerou os plays                                                                                                                                        +
         'custoPlay3s', CASE WHEN a.plays_3s IS NOT NULL AND a.plays_3s > 0                                                                                                                         +
                             THEN ROUND(a.gasto_com_play / a.plays_3s, 4) END,                                                                                                                      +
         -- A janela de atencao deixa de ser implicita                                                                                                                                              +
         'diasComPlay',  a.dias_com_play,                                                                                                                                                           +
         'diasNaJanela', a.dias_na_janela,                                                                                                                                                          +
         'janelaPlay',   CASE WHEN a.dias_com_play > 0                                                                                                                                              +
                              THEN jsonb_build_object('inicio', a.play_ini, 'fim', a.play_fim) END,                                                                                                 +
         'gastoComPlay', CASE WHEN a.dias_com_play > 0 THEN a.gasto_com_play END,                                                                                                                   +
         -- 31: volumes brutos, para o total ser soma/soma                                                                                                                                          +
         'plays3s',           CASE WHEN a.plays_3s > 0 THEN a.plays_3s END,                                                                                                                         +
         'impressoesComPlay', CASE WHEN a.plays_3s > 0 THEN a.impressoes_com_play END                                                                                                               +
       )                                                                                                                                                                                            +
       ORDER BY a.gasto DESC                                                                                                                                                                        +
     ) AS campanhas                                                                                                                                                                                 +
     FROM agregado a, total t                                                                                                                                                                       +
   )                                                                                                                                                                                                +
   SELECT jsonb_build_object(                                                                                                                                                                       +
     'investimentoTotal', (SELECT investimento_total FROM total),                                                                                                                                   +
     'janela',       jsonb_build_object('inicio', v_data_ini, 'fim', v_data_fim),                                                                                                                   +
     'geradoEm',     now(),                                                                                                                                                                         +
     'campanhas',    COALESCE((SELECT campanhas FROM campanhas_json), '[]'::jsonb),                                                                                                                 +
     'totais',       (SELECT jsonb_build_object(                                                                                                                                                    +
                        'campanhas',         x.n,                                                                                                                                                   +
                        'gasto',             x.gasto,                                                                                                                                               +
                        'pctVerba',          CASE WHEN x.gasto > 0 THEN 100.0 END,                                                                                                                  +
                        'impressoes',        x.impressoes,                                                                                                                                          +
                        'cliques',           x.cliques,                                                                                                                                             +
                        'cpm',               CASE WHEN x.impressoes > 0                                                                                                                             +
                                                  THEN ROUND(x.gasto / x.impressoes * 1000, 2) END,                                                                                                 +
                        'campanhasComPlay',  x.n_play,                                                                                                                                              +
                        'plays3s',           x.plays,                                                                                                                                               +
                        'impressoesComPlay', x.imp_play,                                                                                                                                            +
                        'gastoComPlay',      x.gasto_play,                                                                                                                                          +
                        'taxaPlay3s',        CASE WHEN x.imp_play > 0                                                                                                                               +
                                                  THEN ROUND(x.plays::numeric / x.imp_play * 100, 1) END,                                                                                           +
                        'custoPlay3s',       CASE WHEN x.plays > 0                                                                                                                                  +
                                                  THEN ROUND(x.gasto_play / x.plays, 4) END                                                                                                         +
                      ) FROM totais x),                                                                                                                                                             +
     'alertas',      '[]'::jsonb,                                                                                                                                                                   +
     'sugestoes',    '[]'::jsonb,                                                                                                                                                                   +
     'notas', jsonb_build_array(                                                                                                                                                                    +
       'CPM mede custo de exposicao, nao atencao. Ler sempre junto com taxaPlay3s.',                                                                                                                +
       'taxaPlay3s e custoPlay3s sao calculados apenas sobre os dias com medida de play (ver diasComPlay). Se diasComPlay < diasNaJanela, a metrica de atencao cobre um recorte menor que o gasto.',+
       'plays de 3s nao sao ThruPlay. O conector Windsor nao entrega ThruPlay.',                                                                                                                    +
       'status nao e coletado pelo motor; leitura manual no Gerenciador.',                                                                                                                          +
       'totais: cpm, taxaPlay3s e custoPlay3s sao medias ponderadas pelo volume (soma/soma), nunca soma de porcentagens. Play so das pecas com video.',                                             +
       'alertas e sugestoes vazios ate a Fase 2 ser publicada.'                                                                                                                                     +
     )                                                                                                                                                                                              +
   ) INTO v_resultado;                                                                                                                                                                              +
                                                                                                                                                                                                    +
   RETURN v_resultado;                                                                                                                                                                              +
 END;                                                                                                                                                                                               +
 $function$                                                                                                                                                                                         +
 

