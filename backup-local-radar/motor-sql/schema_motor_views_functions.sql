-- ============================================================
-- BACKUP DO MOTOR — RADAR ELEITORAL (oshiovjmopuyrxzborli)
-- Views, Materialized Views e Functions customizadas
-- Gerado via introspeccao SQL (pg_get_viewdef / pg_get_functiondef)
-- NAO inclui dados das tabelas TSE brutas (backup separado)
-- ============================================================

-- ---------- MATERIALIZED VIEWS ----------

-- mv_espectro_por_zona
CREATE MATERIALIZED VIEW public.mv_espectro_por_zona AS
 SELECT v.sg_uf,
    v.cd_municipio,
    v.nr_zona,
        CASE
            WHEN v.cd_cargo = ANY (ARRAY[11, 13]) THEN 'local'::text
            ELSE 'estadual_federal'::text
        END AS cargo_grupo,
    pe.espectro,
    pe.score,
    sum(v.qt_votos) AS total_votos
   FROM tse_votacao_secao v
     JOIN partidos_espectro pe ON pe.sg_partido = v.sg_partido::text
  WHERE v.cd_cargo = ANY (ARRAY[1, 3, 5, 6, 7, 11, 13])
  GROUP BY v.sg_uf, v.cd_municipio, v.nr_zona, (
        CASE
            WHEN v.cd_cargo = ANY (ARRAY[11, 13]) THEN 'local'::text
            ELSE 'estadual_federal'::text
        END), pe.espectro, pe.score;

-- mv_espectro_zona
CREATE MATERIALIZED VIEW public.mv_espectro_zona AS
 SELECT sg_uf,
    cd_municipio,
    nr_zona,
    ano_eleicao,
        CASE
            WHEN sg_partido::text = ANY (ARRAY['PL'::character varying::text, 'PP'::character varying::text, 'REPUBLICANOS'::character varying::text, 'UNIÃO'::character varying::text, 'NOVO'::character varying::text, 'PSC'::character varying::text, 'PATRIOTA'::character varying::text, 'PTB'::character varying::text, 'DC'::character varying::text, 'PRTB'::character varying::text, 'PMB'::character varying::text]) THEN 'DIREITA'::text
            WHEN sg_partido::text = ANY (ARRAY['PT'::character varying::text, 'PSOL'::character varying::text, 'PCdoB'::character varying::text, 'PDT'::character varying::text, 'PSB'::character varying::text, 'PV'::character varying::text, 'REDE'::character varying::text, 'PSTU'::character varying::text, 'PCB'::character varying::text, 'PCO'::character varying::text, 'UP'::character varying::text]) THEN 'ESQUERDA'::text
            WHEN sg_partido::text = ANY (ARRAY['MDB'::character varying::text, 'PSDB'::character varying::text, 'PSD'::character varying::text, 'CIDADANIA'::character varying::text, 'SOLIDARIEDADE'::character varying::text, 'PODE'::character varying::text, 'AVANTE'::character varying::text, 'PROS'::character varying::text]) THEN 'CENTRO'::text
            ELSE 'OUTRO'::text
        END AS espectro,
    sum(qt_votos) AS total_votos
   FROM tse_votacao_secao v
  GROUP BY sg_uf, cd_municipio, nr_zona, ano_eleicao, (
        CASE
            WHEN sg_partido::text = ANY (ARRAY['PL'::character varying::text, 'PP'::character varying::text, 'REPUBLICANOS'::character varying::text, 'UNIÃO'::character varying::text, 'NOVO'::character varying::text, 'PSC'::character varying::text, 'PATRIOTA'::character varying::text, 'PTB'::character varying::text, 'DC'::character varying::text, 'PRTB'::character varying::text, 'PMB'::character varying::text]) THEN 'DIREITA'::text
            WHEN sg_partido::text = ANY (ARRAY['PT'::character varying::text, 'PSOL'::character varying::text, 'PCdoB'::character varying::text, 'PDT'::character varying::text, 'PSB'::character varying::text, 'PV'::character varying::text, 'REDE'::character varying::text, 'PSTU'::character varying::text, 'PCB'::character varying::text, 'PCO'::character varying::text, 'UP'::character varying::text]) THEN 'ESQUERDA'::text
            WHEN sg_partido::text = ANY (ARRAY['MDB'::character varying::text, 'PSDB'::character varying::text, 'PSD'::character varying::text, 'CIDADANIA'::character varying::text, 'SOLIDARIEDADE'::character varying::text, 'PODE'::character varying::text, 'AVANTE'::character varying::text, 'PROS'::character varying::text]) THEN 'CENTRO'::text
            ELSE 'OUTRO'::text
        END);

-- mv_perfil_zona
CREATE MATERIALIZED VIEW public.mv_perfil_zona AS
 SELECT sg_uf,
    cd_municipio,
    nr_zona,
    ano_eleicao,
    ds_faixa_etaria,
    ds_genero,
    sum(qt_eleitores) AS total_eleitores
   FROM tse_perfil_eleitorado pe
  GROUP BY sg_uf, cd_municipio, nr_zona, ano_eleicao, ds_faixa_etaria, ds_genero;

-- mv_rj_features_zona
CREATE MATERIALIZED VIEW public.mv_rj_features_zona AS
 WITH federal_2022 AS (
         SELECT tse_votacao_secao.cd_municipio,
            tse_votacao_secao.nr_zona,
            sum(tse_votacao_secao.qt_votos) AS votos_federal_2022,
            sum(tse_votacao_secao.qt_votos) FILTER (WHERE tse_votacao_secao.sg_partido::text = 'PL'::text) AS votos_pl_federal_2022
           FROM tse_votacao_secao
          WHERE tse_votacao_secao.sg_uf = 'RJ'::bpchar AND tse_votacao_secao.ano_eleicao = 2022 AND tse_votacao_secao.nr_turno = 1 AND tse_votacao_secao.cd_cargo = 6 AND tse_votacao_secao.qt_votos >= 0
          GROUP BY tse_votacao_secao.cd_municipio, tse_votacao_secao.nr_zona
        ), federal_candidato_2022 AS (
         SELECT tse_votacao_secao.cd_municipio,
            tse_votacao_secao.nr_zona,
            tse_votacao_secao.sq_candidato,
            max(tse_votacao_secao.nm_candidato::text) AS nm_candidato,
            sum(tse_votacao_secao.qt_votos) AS votos
           FROM tse_votacao_secao
          WHERE tse_votacao_secao.sg_uf = 'RJ'::bpchar AND tse_votacao_secao.ano_eleicao = 2022 AND tse_votacao_secao.nr_turno = 1 AND tse_votacao_secao.cd_cargo = 6 AND tse_votacao_secao.sq_candidato IS NOT NULL AND tse_votacao_secao.sq_candidato > 0 AND tse_votacao_secao.qt_votos >= 0
          GROUP BY tse_votacao_secao.cd_municipio, tse_votacao_secao.nr_zona, tse_votacao_secao.sq_candidato
        ), principal_federal_2022 AS (
         SELECT DISTINCT ON (federal_candidato_2022.cd_municipio, federal_candidato_2022.nr_zona) federal_candidato_2022.cd_municipio,
            federal_candidato_2022.nr_zona,
            federal_candidato_2022.sq_candidato,
            federal_candidato_2022.nm_candidato,
            federal_candidato_2022.votos
           FROM federal_candidato_2022
          ORDER BY federal_candidato_2022.cd_municipio, federal_candidato_2022.nr_zona, federal_candidato_2022.votos DESC, federal_candidato_2022.sq_candidato
        ), vereador_2024 AS (
         SELECT tse_votacao_secao.cd_municipio,
            tse_votacao_secao.nr_zona,
            sum(tse_votacao_secao.qt_votos) AS votos_vereador_2024,
            sum(tse_votacao_secao.qt_votos) FILTER (WHERE tse_votacao_secao.sg_partido::text = 'PL'::text) AS votos_pl_vereador_2024,
            count(DISTINCT tse_votacao_secao.nr_secao)::integer AS secoes_2024
           FROM tse_votacao_secao
          WHERE tse_votacao_secao.sg_uf = 'RJ'::bpchar AND tse_votacao_secao.ano_eleicao = 2024 AND tse_votacao_secao.nr_turno = 1 AND tse_votacao_secao.cd_cargo = 13 AND tse_votacao_secao.qt_votos >= 0
          GROUP BY tse_votacao_secao.cd_municipio, tse_votacao_secao.nr_zona
        ), comparecimento_2024 AS (
         SELECT x.cd_municipio,
            x.nm_municipio,
            x.nr_zona,
            x.qt_aptos,
            x.qt_comparecimento,
            x.qt_abstencoes
           FROM ( SELECT c_1.ano_eleicao,
                    c_1.cd_tipo_eleicao,
                    c_1.cd_eleicao,
                    c_1.nr_turno,
                    c_1.sg_uf,
                    c_1.cd_municipio,
                    c_1.nm_municipio,
                    c_1.nr_zona,
                    c_1.st_voto_em_transito,
                    c_1.qt_aptos,
                    c_1.qt_comparecimento,
                    c_1.qt_abstencoes,
                    c_1.qt_secoes_principais,
                    c_1.qt_secoes_agregadas,
                    c_1.qt_secoes_nao_instaladas,
                    c_1.qt_total_secoes,
                    c_1.qt_eleitores_secoes_nao_instaladas,
                    c_1.cargos_origem,
                    c_1.dt_geracao,
                    c_1.dt_ultima_totalizacao,
                    c_1.arquivo_origem,
                    c_1.arquivo_sha256,
                    c_1.importado_em,
                    row_number() OVER (PARTITION BY c_1.cd_municipio, c_1.nr_zona ORDER BY c_1.qt_aptos DESC, c_1.cd_eleicao DESC) AS ordem
                   FROM tse_comparecimento_zona c_1
                  WHERE c_1.sg_uf = 'RJ'::bpchar AND c_1.ano_eleicao = 2024 AND c_1.nr_turno = 1 AND c_1.st_voto_em_transito = false) x
          WHERE x.ordem = 1
        ), perfil_2024 AS (
         SELECT tse_perfil_zona.cd_municipio,
            tse_perfil_zona.nr_zona,
            tse_perfil_zona.qt_eleitores,
            tse_perfil_zona.qt_age_35_44 + tse_perfil_zona.qt_age_45_59 + tse_perfil_zona.qt_age_60_plus AS eleitores_35_mais,
            tse_perfil_zona.qt_edu_superior AS eleitores_superior
           FROM tse_perfil_zona
          WHERE tse_perfil_zona.sg_uf = 'RJ'::bpchar AND tse_perfil_zona.ano_eleicao = 2024
        )
 SELECT f.cd_municipio,
    c.nm_municipio,
    f.nr_zona,
    f.votos_federal_2022,
    COALESCE(f.votos_pl_federal_2022, 0::bigint) AS votos_pl_federal_2022,
    round(100.0 * COALESCE(f.votos_pl_federal_2022, 0::bigint)::numeric / NULLIF(f.votos_federal_2022, 0)::numeric, 4) AS pl_federal_2022_pct,
    v.votos_vereador_2024,
    COALESCE(v.votos_pl_vereador_2024, 0::bigint) AS votos_pl_vereador_2024,
    round(100.0 * COALESCE(v.votos_pl_vereador_2024, 0::bigint)::numeric / NULLIF(v.votos_vereador_2024, 0)::numeric, 4) AS pl_vereador_2024_pct,
    c.qt_aptos AS eleitorado_2024,
    c.qt_comparecimento AS comparecimento_2024,
    c.qt_abstencoes AS abstencoes_2024,
    round(100.0 * c.qt_abstencoes::numeric / NULLIF(c.qt_aptos, 0)::numeric, 4) AS abstencao_2024_pct,
    p.eleitores_35_mais,
    round(100.0 * p.eleitores_35_mais::numeric / NULLIF(p.qt_eleitores, 0)::numeric, 4) AS idade_35_mais_pct,
    p.eleitores_superior,
    round(100.0 * p.eleitores_superior::numeric / NULLIF(p.qt_eleitores, 0)::numeric, 4) AS superior_pct,
    v.secoes_2024,
    round(c.qt_aptos::numeric / NULLIF(v.secoes_2024, 0)::numeric, 2) AS eleitores_por_secao,
    pc.sq_candidato AS principal_federal_sq_candidato,
    pc.nm_candidato AS principal_federal_nome,
    pc.votos AS principal_federal_votos,
    round(100.0 * pc.votos::numeric / NULLIF(f.votos_federal_2022, 0)::numeric, 4) AS principal_federal_pct,
    'TSE_2022_2024'::text AS fonte,
    CURRENT_DATE AS atualizado_em
   FROM federal_2022 f
     JOIN vereador_2024 v USING (cd_municipio, nr_zona)
     JOIN comparecimento_2024 c USING (cd_municipio, nr_zona)
     JOIN perfil_2024 p USING (cd_municipio, nr_zona)
     LEFT JOIN principal_federal_2022 pc USING (cd_municipio, nr_zona);

-- vw_diretor_territorial_eleitoral
CREATE MATERIALIZED VIEW public.vw_diretor_territorial_eleitoral AS
 WITH bloco AS (
         SELECT unnest(ARRAY['SOLIDARIEDADE'::text, 'PODE'::text, 'PODEMOS'::text, 'REPUBLICANOS'::text, 'MDB'::text, 'PSD'::text, 'PP'::text, 'PSDB'::text, 'PATRIOTA'::text, 'CIDADANIA'::text, 'AVANTE'::text, 'PRD'::text, 'PSC'::text, 'PTB'::text, 'PROS'::text, 'AGIR'::text, 'PMB'::text, 'PMN'::text]) AS sg_partido
        ), votos AS (
         SELECT v_1.sg_uf,
            v_1.cd_municipio,
            v_1.ano_eleicao,
            v_1.cd_cargo,
            v_1.ds_cargo,
            sum(v_1.qt_votos) AS votos_validos,
            sum(v_1.qt_votos) FILTER (WHERE (v_1.sg_partido::text IN ( SELECT bloco.sg_partido
                   FROM bloco))) AS volume_bloco,
            count(DISTINCT v_1.nr_zona) AS zonas
           FROM tse_votacao_secao v_1
          WHERE v_1.qt_votos > 0 AND v_1.cd_cargo IS NOT NULL AND v_1.status_cargo = 'validado'::text
          GROUP BY v_1.sg_uf, v_1.cd_municipio, v_1.ano_eleicao, v_1.cd_cargo, v_1.ds_cargo
        ), elei AS (
         SELECT tse_perfil_eleitorado.sg_uf,
            tse_perfil_eleitorado.cd_municipio,
            tse_perfil_eleitorado.ano_eleicao,
            sum(tse_perfil_eleitorado.qt_eleitores) AS eleitorado
           FROM tse_perfil_eleitorado
          GROUP BY tse_perfil_eleitorado.sg_uf, tse_perfil_eleitorado.cd_municipio, tse_perfil_eleitorado.ano_eleicao
        ), nomes AS (
         SELECT DISTINCT ON (tse_locais_votacao.sg_uf, tse_locais_votacao.cd_municipio) tse_locais_votacao.sg_uf,
            tse_locais_votacao.cd_municipio,
            tse_locais_votacao.nm_municipio
           FROM tse_locais_votacao
          WHERE tse_locais_votacao.nm_municipio IS NOT NULL
        )
 SELECT v.sg_uf,
    v.cd_municipio AS municipio_id,
    n.nm_municipio AS municipio_nome,
    v.ano_eleicao,
    v.cd_cargo,
    v.ds_cargo,
    e.eleitorado,
    v.votos_validos,
    v.volume_bloco AS volume_historico_bloco,
    round(100.0 * v.volume_bloco::numeric / NULLIF(v.votos_validos, 0)::numeric, 2) AS share_historico_bloco,
    round(100.0 * v.votos_validos::numeric / NULLIF(e.eleitorado, 0)::numeric, 1) AS comparecimento_historico,
    rank() OVER (PARTITION BY v.sg_uf, v.ano_eleicao, v.cd_cargo ORDER BY v.volume_bloco DESC) AS ranking_volume_historico,
    rank() OVER (PARTITION BY v.sg_uf, v.ano_eleicao, v.cd_cargo ORDER BY (v.volume_bloco::numeric / NULLIF(v.votos_validos, 0)::numeric) DESC) AS ranking_share_historico,
    'historico_tse'::text AS fonte,
    v.ano_eleicao AS data_atualizacao,
    'validado_por_cargo'::text AS status_dados
   FROM votos v
     LEFT JOIN elei e USING (sg_uf, cd_municipio, ano_eleicao)
     LEFT JOIN nomes n USING (sg_uf, cd_municipio);

-- ---------- VIEWS ----------

-- vw_auditoria_candidato_territorial
CREATE OR REPLACE VIEW public.vw_auditoria_candidato_territorial AS
 WITH i AS (
         SELECT candidato_identidades_eleitorais.id,
            candidato_identidades_eleitorais.campanha_id,
            candidato_identidades_eleitorais.sq_candidato,
            candidato_identidades_eleitorais.ano_eleicao,
            candidato_identidades_eleitorais.nr_turno,
            candidato_identidades_eleitorais.sg_uf,
            candidato_identidades_eleitorais.cd_municipio,
            candidato_identidades_eleitorais.cd_cargo,
            candidato_identidades_eleitorais.nm_candidato,
            candidato_identidades_eleitorais.sg_partido,
            candidato_identidades_eleitorais.fonte,
            candidato_identidades_eleitorais.validado_em
           FROM candidato_identidades_eleitorais
        ), base AS (
         SELECT i.id AS identidade_id,
            i.campanha_id,
            i.ano_eleicao,
            i.nr_turno,
            i.sg_uf,
            i.cd_municipio,
            i.cd_cargo,
            i.sq_candidato,
            i.nm_candidato,
            i.sg_partido,
            v.nr_zona,
            v.nr_secao,
            v.nr_local_votacao,
            v.nm_local_votacao,
            v.ds_local_votacao_endereco,
            v.qt_votos
           FROM i
             JOIN tse_votacao_secao v ON v.sq_candidato = i.sq_candidato AND v.ano_eleicao = i.ano_eleicao AND v.nr_turno = i.nr_turno AND v.sg_uf = i.sg_uf AND v.cd_municipio = i.cd_municipio AND v.cd_cargo = i.cd_cargo
        ), totais AS (
         SELECT base.identidade_id,
            sum(base.qt_votos) AS votos_total
           FROM base
          GROUP BY base.identidade_id
        )
 SELECT b.identidade_id,
    b.campanha_id,
    b.ano_eleicao,
    b.nr_turno,
    b.sg_uf,
    b.cd_municipio,
    b.cd_cargo,
    b.sq_candidato,
    b.nm_candidato,
    b.sg_partido,
    b.nr_zona,
    b.nr_secao,
    b.nr_local_votacao,
    b.nm_local_votacao,
    b.ds_local_votacao_endereco,
    b.qt_votos::bigint AS votos_secao,
    round(100.0 * b.qt_votos::numeric / NULLIF(t.votos_total, 0)::numeric, 4) AS pct_voto_candidato,
    t.votos_total
   FROM base b
     JOIN totais t USING (identidade_id);

-- vw_candidato_historico_municipio
CREATE OR REPLACE VIEW public.vw_candidato_historico_municipio AS
 WITH votos AS (
         SELECT i.campanha_id,
            i.ano_eleicao,
            i.sq_candidato,
            i.cd_cargo,
            v_1.cd_municipio,
            COALESCE(v_1.nm_municipio, m.nm_municipio::text) AS nm_municipio,
            sum(v_1.tot_votos)::bigint AS votos_municipio
           FROM candidato_identidades_eleitorais i
             JOIN tse_votos_zona_candidato v_1 ON v_1.sq_candidato = i.sq_candidato AND v_1.ano_eleicao = i.ano_eleicao AND v_1.nr_turno = i.nr_turno AND v_1.sg_uf = i.sg_uf::text AND v_1.cd_cargo = i.cd_cargo AND (i.cd_municipio = 0 OR v_1.cd_municipio = i.cd_municipio)
             LEFT JOIN municipios_correspondencia m ON m.cd_municipio_tse = v_1.cd_municipio AND m.sg_uf::text = v_1.sg_uf
          GROUP BY i.campanha_id, i.ano_eleicao, i.sq_candidato, i.cd_cargo, v_1.cd_municipio, (COALESCE(v_1.nm_municipio, m.nm_municipio::text))
        ), totais AS (
         SELECT votos.campanha_id,
            votos.ano_eleicao,
            votos.sq_candidato,
            votos.cd_cargo,
            sum(votos.votos_municipio)::bigint AS votos_total
           FROM votos
          GROUP BY votos.campanha_id, votos.ano_eleicao, votos.sq_candidato, votos.cd_cargo
        )
 SELECT v.campanha_id,
    v.ano_eleicao,
    v.sq_candidato,
    v.cd_cargo,
    v.cd_municipio,
    v.nm_municipio,
    v.votos_municipio,
    t.votos_total,
        CASE
            WHEN t.votos_total > 0 THEN round(100.0 * v.votos_municipio::numeric / t.votos_total::numeric, 4)
            ELSE 0::numeric
        END AS concentracao_pct
   FROM votos v
     JOIN totais t USING (campanha_id, ano_eleicao, sq_candidato, cd_cargo);

-- vw_cobertura_lideranca
CREATE OR REPLACE VIEW public.vw_cobertura_lideranca AS
 SELECT s.campanha_id,
    s.cd_municipio,
    s.sg_uf,
    s.score_prioridade,
    s.classificacao,
    count(l.id) FILTER (WHERE l.status = 'ativa'::text) AS liderancas_ativas
   FROM scores_territoriais s
     LEFT JOIN liderancas l ON l.campanha_id = s.campanha_id AND l.cd_municipio = s.cd_municipio::text
  WHERE s.score_prioridade >= 70::numeric
  GROUP BY s.campanha_id, s.cd_municipio, s.sg_uf, s.score_prioridade, s.classificacao
 HAVING count(l.id) FILTER (WHERE l.status = 'ativa'::text) = 0;

-- vw_concorrente_bairro
CREATE OR REPLACE VIEW public.vw_concorrente_bairro AS
 SELECT cc.id AS concorrente_id,
    cc.campanha_id,
    cc.nome,
    cc.nome_urna,
    cc.tipo,
    cc.sg_partido,
    cc.municipio,
    cc.ano_referencia,
    cc.votos_referencia,
    l.nm_bairro,
    sum(v.qt_votos) AS votos_bairro
   FROM candidato_concorrentes cc
     JOIN tse_votacao_secao v ON v.ano_eleicao = cc.ano_referencia AND upper(v.nm_candidato::text) = upper(cc.nome) AND v.cd_cargo =
        CASE cc.cargo
            WHEN 'Deputado Federal'::text THEN 6
            WHEN 'Deputado Estadual'::text THEN 7
            WHEN 'Vereador'::text THEN 13
            ELSE NULL::integer
        END
     JOIN tse_locais_votacao l ON l.ano_eleicao = v.ano_eleicao AND l.cd_municipio = v.cd_municipio AND l.nr_zona = v.nr_zona AND l.nr_secao = v.nr_secao AND l.nr_local_votacao = v.nr_local_votacao
  WHERE l.nm_bairro IS NOT NULL
  GROUP BY cc.id, cc.campanha_id, cc.nome, cc.nome_urna, cc.tipo, cc.sg_partido, cc.municipio, cc.ano_referencia, cc.votos_referencia, l.nm_bairro;

-- vw_concorrente_municipio
CREATE OR REPLACE VIEW public.vw_concorrente_municipio AS
 SELECT cc.id AS concorrente_id,
    cc.campanha_id,
    cc.nome,
    cc.nome_urna,
    cc.tipo,
    cc.sg_partido,
    cc.cargo,
    cc.ano_referencia,
    cc.votos_referencia,
    a.cd_municipio,
    COALESCE(mc.nm_municipio, a.cd_municipio::text::character varying) AS nm_municipio,
    sum(a.tot_votos)::bigint AS votos_municipio
   FROM candidato_concorrentes cc
     JOIN tse_votos_zona_candidato a ON a.ano_eleicao = cc.ano_referencia AND upper(a.nm_candidato) = upper(cc.nome) AND a.cd_cargo =
        CASE cc.cargo
            WHEN 'Deputado Federal'::text THEN 6
            WHEN 'Deputado Estadual'::text THEN 7
            WHEN 'Vereador'::text THEN 13
            WHEN 'Governador'::text THEN 3
            WHEN 'Senador'::text THEN 5
            WHEN 'Presidente'::text THEN 1
            ELSE NULL::integer
        END
     LEFT JOIN municipios_correspondencia mc ON mc.cd_municipio_tse = a.cd_municipio AND mc.sg_uf::text = a.sg_uf
  GROUP BY cc.id, cc.campanha_id, cc.nome, cc.nome_urna, cc.tipo, cc.sg_partido, cc.cargo, cc.ano_referencia, cc.votos_referencia, a.cd_municipio, mc.nm_municipio;

-- vw_eficiencia_agenda
CREATE OR REPLACE VIEW public.vw_eficiencia_agenda AS
 SELECT a.campanha_id,
    count(*) FILTER (WHERE a.data_hora >= (now() - '30 days'::interval)) AS total_agendas_30d,
    count(*) FILTER (WHERE a.data_hora >= (now() - '30 days'::interval) AND COALESCE(s.score_prioridade, 0::numeric) >= 60::numeric) AS agendas_score_alto_30d,
    round(100.0 * count(*) FILTER (WHERE a.data_hora >= (now() - '30 days'::interval) AND COALESCE(s.score_prioridade, 0::numeric) >= 60::numeric)::numeric / NULLIF(count(*) FILTER (WHERE a.data_hora >= (now() - '30 days'::interval)), 0)::numeric, 1) AS pct_agendas_score_alto_30d,
    COALESCE(sum(a.custo_estimado) FILTER (WHERE a.data_hora >= (now() - '30 days'::interval) AND COALESCE(s.score_prioridade, 0::numeric) < 40::numeric), 0::numeric) AS custo_desperdicio_30d
   FROM agendas a
     LEFT JOIN scores_territoriais s ON s.campanha_id = a.campanha_id AND s.cd_municipio::text = a.cd_municipio
  GROUP BY a.campanha_id;

-- vw_espectro_municipio_cargo
CREATE OR REPLACE VIEW public.vw_espectro_municipio_cargo AS
 SELECT r.ano_eleicao,
    r.sg_uf,
    r.cd_municipio,
    r.nm_municipio,
    r.cd_cargo,
    r.ds_cargo,
    round(sum(r.qt_votos::numeric * (pe.score::numeric - 5.0)) / NULLIF(sum(r.qt_votos), 0::numeric), 2) AS indice,
        CASE
            WHEN (sum(r.qt_votos::numeric * (pe.score::numeric - 5.0)) / NULLIF(sum(r.qt_votos), 0::numeric)) < '-1.5'::numeric THEN 'esquerda'::text
            WHEN (sum(r.qt_votos::numeric * (pe.score::numeric - 5.0)) / NULLIF(sum(r.qt_votos), 0::numeric)) < '-0.5'::numeric THEN 'centro-esquerda'::text
            WHEN (sum(r.qt_votos::numeric * (pe.score::numeric - 5.0)) / NULLIF(sum(r.qt_votos), 0::numeric)) < 0.5 THEN 'centro'::text
            WHEN (sum(r.qt_votos::numeric * (pe.score::numeric - 5.0)) / NULLIF(sum(r.qt_votos), 0::numeric)) < 1.5 THEN 'centro-direita'::text
            ELSE 'direita'::text
        END AS classificacao,
    sum(r.qt_votos) AS total_votos
   FROM tse_resultado_municipio_partido r
     JOIN partidos_espectro pe ON pe.sg_partido = r.sg_partido
  GROUP BY r.ano_eleicao, r.sg_uf, r.cd_municipio, r.nm_municipio, r.cd_cargo, r.ds_cargo;

-- vw_facebook_observers
CREATE OR REPLACE VIEW public.vw_facebook_observers AS
 SELECT s.id,
    s.observer_type,
    s.perfil_nome,
    s.perfil_url,
    s.perfil_id_fb,
    s.status,
    s.grupos_ids,
    s.total_posts_coletados,
    s.ultima_varredura,
    s.ciclos_completos,
    s.erro_ultimo,
    c.nome_candidato
   FROM facebook_observer_sessions s
     LEFT JOIN campanhas c ON c.id = s.campanha_id
  ORDER BY s.observer_type, s.ultima_varredura DESC NULLS LAST;

-- vw_feed_consolidado
CREATE OR REPLACE VIEW public.vw_feed_consolidado AS
 SELECT n.id,
    n.titulo,
    n.resumo,
    n.url,
    n.publicado_at,
    n.coletado_at,
    n.sentimento,
    n.municipios_mencionados,
    n.candidatos_mencionados,
    n.relevancia_score,
    n.origem,
    n.sg_uf,
    f.nome AS fonte_nome,
    f.tipo AS fonte_tipo,
    s.perfil_nome AS observer_nome,
    s.observer_type
   FROM noticias_monitoramento n
     LEFT JOIN fontes_monitoramento f ON f.id = n.fonte_id
     LEFT JOIN facebook_observer_sessions s ON s.id = n.observer_id
  WHERE n.publicado_at > (now() - '48:00:00'::interval) OR n.coletado_at > (now() - '48:00:00'::interval)
  ORDER BY (COALESCE(n.publicado_at, n.coletado_at)) DESC;

-- vw_forca_partido_municipio
CREATE OR REPLACE VIEW public.vw_forca_partido_municipio AS
 SELECT r.ano_eleicao,
    r.sg_uf,
    r.cd_municipio,
    r.nm_municipio,
    r.cd_cargo,
    r.ds_cargo,
    r.sg_partido,
    pe.espectro,
    pe.score,
    r.qt_votos,
    round(100.0 * r.qt_votos::numeric / NULLIF(sum(r.qt_votos) OVER (PARTITION BY r.ano_eleicao, r.sg_uf, r.cd_municipio, r.cd_cargo), 0::numeric), 2) AS share_pct,
    rank() OVER (PARTITION BY r.ano_eleicao, r.sg_uf, r.cd_municipio, r.cd_cargo ORDER BY r.qt_votos DESC) AS rank_no_municipio
   FROM tse_resultado_municipio_partido r
     JOIN partidos_espectro pe ON pe.sg_partido = r.sg_partido;

-- vw_indice_ideologico_municipio
CREATE OR REPLACE VIEW public.vw_indice_ideologico_municipio AS
 SELECT sg_uf,
    cd_municipio,
    cargo_grupo,
    round(sum(total_votos::numeric * (score::numeric - 5.0)) / NULLIF(sum(total_votos), 0::numeric), 2) AS indice,
        CASE
            WHEN (sum(total_votos * (score - 5)) / NULLIF(sum(total_votos), 0::numeric)) < '-1.5'::numeric THEN 'esquerda'::text
            WHEN (sum(total_votos * (score - 5)) / NULLIF(sum(total_votos), 0::numeric)) < '-0.5'::numeric THEN 'centro-esquerda'::text
            WHEN (sum(total_votos * (score - 5)) / NULLIF(sum(total_votos), 0::numeric)) < 0.5 THEN 'centro'::text
            WHEN (sum(total_votos * (score - 5)) / NULLIF(sum(total_votos), 0::numeric)) < 1.5 THEN 'centro-direita'::text
            ELSE 'direita'::text
        END AS classificacao,
    sum(total_votos) AS total_votos
   FROM mv_espectro_por_zona
  GROUP BY sg_uf, cd_municipio, cargo_grupo;

-- vw_indice_ideologico_zona
CREATE OR REPLACE VIEW public.vw_indice_ideologico_zona AS
 SELECT sg_uf,
    cd_municipio,
    nr_zona,
    cargo_grupo,
    round(sum(total_votos::numeric * (score::numeric - 5.0)) / NULLIF(sum(total_votos), 0::numeric), 2) AS indice,
        CASE
            WHEN (sum(total_votos * (score - 5)) / NULLIF(sum(total_votos), 0::numeric)) < '-1.5'::numeric THEN 'esquerda'::text
            WHEN (sum(total_votos * (score - 5)) / NULLIF(sum(total_votos), 0::numeric)) < '-0.5'::numeric THEN 'centro-esquerda'::text
            WHEN (sum(total_votos * (score - 5)) / NULLIF(sum(total_votos), 0::numeric)) < 0.5 THEN 'centro'::text
            WHEN (sum(total_votos * (score - 5)) / NULLIF(sum(total_votos), 0::numeric)) < 1.5 THEN 'centro-direita'::text
            ELSE 'direita'::text
        END AS classificacao,
    sum(total_votos) AS total_votos_zona
   FROM mv_espectro_por_zona
  GROUP BY sg_uf, cd_municipio, nr_zona, cargo_grupo;

-- vw_integridade_local_candidato
CREATE OR REPLACE VIEW public.vw_integridade_local_candidato AS
 WITH votos AS (
         SELECT i_1.id AS identidade_id,
            v_1.nr_secao,
            v_1.nr_local_votacao,
            g.status_vinculo,
            g.local_votacao_id
           FROM candidato_identidades_eleitorais i_1
             JOIN tse_votacao_secao v_1 ON v_1.sq_candidato = i_1.sq_candidato AND v_1.ano_eleicao = i_1.ano_eleicao AND v_1.nr_turno = i_1.nr_turno AND v_1.sg_uf = i_1.sg_uf AND v_1.cd_municipio = i_1.cd_municipio AND v_1.cd_cargo = i_1.cd_cargo
             LEFT JOIN tse_secao_local_geo g ON g.ano_eleicao = v_1.ano_eleicao AND g.nr_turno = v_1.nr_turno AND g.sg_uf = v_1.sg_uf AND g.cd_municipio = v_1.cd_municipio AND g.nr_zona = v_1.nr_zona AND g.nr_secao = v_1.nr_secao
        )
 SELECT i.id AS identidade_id,
    count(v.nr_secao) AS secoes_com_voto,
    count(v.nr_secao) FILTER (WHERE v.nr_local_votacao IS NULL) AS secoes_sem_local_no_resultado,
    count(v.nr_secao) FILTER (WHERE v.status_vinculo = 'VINCULADO'::text) AS secoes_com_local_georreferenciado,
    count(v.nr_secao) FILTER (WHERE v.status_vinculo IS DISTINCT FROM 'VINCULADO'::text) AS secoes_sem_vinculo_local,
    round(100.0 * count(v.nr_secao) FILTER (WHERE v.status_vinculo = 'VINCULADO'::text)::numeric / NULLIF(count(v.nr_secao), 0)::numeric, 2) AS cobertura_local_pct,
        CASE
            WHEN count(v.nr_secao) = 0 THEN 'SEM_VOTOS'::text
            WHEN count(v.nr_secao) FILTER (WHERE v.nr_local_votacao IS NULL) > 0 THEN 'PENDENTE_LOCAL_NO_RESULTADO'::text
            WHEN count(v.nr_secao) FILTER (WHERE v.status_vinculo = 'VINCULADO'::text) = count(v.nr_secao) THEN 'APTO_PARA_RUA'::text
            WHEN count(v.nr_secao) FILTER (WHERE v.status_vinculo = ANY (ARRAY['AMBIGUO'::text, 'CONFLITO_FONTE'::text])) > 0 THEN 'PENDENTE_REVISAO_LOCAL'::text
            ELSE 'PENDENTE_GEOREFERENCIAMENTO'::text
        END AS status
   FROM candidato_identidades_eleitorais i
     LEFT JOIN votos v ON v.identidade_id = i.id
  GROUP BY i.id;

-- vw_marica_secao_local_auditoria
CREATE OR REPLACE VIEW public.vw_marica_secao_local_auditoria AS
 WITH identidade AS (
         SELECT i.id AS identidade_id,
            i.sq_candidato,
            i.ano_eleicao,
            i.nr_turno,
            i.sg_uf,
            i.cd_municipio,
            i.cd_cargo,
            i.cd_tipo_eleicao,
            i.cd_eleicao
           FROM candidato_identidades_eleitorais i
          WHERE i.sq_candidato = '190002218058'::bigint AND i.ano_eleicao = 2024 AND i.nr_turno = 1 AND i.sg_uf = 'RJ'::bpchar AND i.cd_municipio = 58530 AND i.cd_cargo = 13 AND i.cd_tipo_eleicao = 2 AND i.cd_eleicao = 619
        ), secoes AS (
         SELECT i.identidade_id,
            i.sq_candidato,
            i.ano_eleicao,
            i.nr_turno,
            i.sg_uf,
            i.cd_municipio,
            i.cd_cargo,
            i.cd_tipo_eleicao,
            i.cd_eleicao,
            v.nr_zona,
            v.nr_secao,
            sum(v.qt_votos) AS votos_secao,
            count(*) AS linhas_resultado,
            count(DISTINCT v.nr_local_votacao) FILTER (WHERE v.nr_local_votacao IS NOT NULL) AS locais_resultado_distintos,
                CASE
                    WHEN count(DISTINCT v.nr_local_votacao) FILTER (WHERE v.nr_local_votacao IS NOT NULL) <= 1 THEN max(v.nr_local_votacao)
                    ELSE NULL::integer
                END AS nr_local_votacao_resultado,
            count(DISTINCT upper(regexp_replace(TRIM(BOTH FROM v.nm_local_votacao), '\s+'::text, ' '::text, 'g'::text))) FILTER (WHERE NULLIF(TRIM(BOTH FROM v.nm_local_votacao), ''::text) IS NOT NULL) AS nomes_resultado_distintos,
            count(DISTINCT upper(regexp_replace(TRIM(BOTH FROM v.ds_local_votacao_endereco), '\s+'::text, ' '::text, 'g'::text))) FILTER (WHERE NULLIF(TRIM(BOTH FROM v.ds_local_votacao_endereco), ''::text) IS NOT NULL) AS enderecos_resultado_distintos,
            max(upper(regexp_replace(TRIM(BOTH FROM v.nm_local_votacao), '\s+'::text, ' '::text, 'g'::text))) FILTER (WHERE NULLIF(TRIM(BOTH FROM v.nm_local_votacao), ''::text) IS NOT NULL) AS nome_resultado_norm,
            max(upper(regexp_replace(TRIM(BOTH FROM v.ds_local_votacao_endereco), '\s+'::text, ' '::text, 'g'::text))) FILTER (WHERE NULLIF(TRIM(BOTH FROM v.ds_local_votacao_endereco), ''::text) IS NOT NULL) AS endereco_resultado_norm
           FROM identidade i
             JOIN tse_votacao_secao v ON v.sq_candidato = i.sq_candidato AND v.ano_eleicao = i.ano_eleicao AND v.nr_turno = i.nr_turno AND v.sg_uf = i.sg_uf AND v.cd_municipio = i.cd_municipio AND v.cd_cargo = i.cd_cargo AND v.cd_tipo_eleicao = i.cd_tipo_eleicao AND v.cd_eleicao = i.cd_eleicao
          WHERE v.nr_secao IS NOT NULL AND v.qt_votos >= 0
          GROUP BY i.identidade_id, i.sq_candidato, i.ano_eleicao, i.nr_turno, i.sg_uf, i.cd_municipio, i.cd_cargo, i.cd_tipo_eleicao, i.cd_eleicao, v.nr_zona, v.nr_secao
        ), inventario AS (
         SELECT s.identidade_id,
            s.sq_candidato,
            s.ano_eleicao,
            s.nr_turno,
            s.sg_uf,
            s.cd_municipio,
            s.cd_cargo,
            s.cd_tipo_eleicao,
            s.cd_eleicao,
            s.nr_zona,
            s.nr_secao,
            s.votos_secao,
            s.linhas_resultado,
            s.locais_resultado_distintos,
            s.nr_local_votacao_resultado,
            s.nomes_resultado_distintos,
            s.enderecos_resultado_distintos,
            s.nome_resultado_norm,
            s.endereco_resultado_norm,
            COALESCE(l.local_linhas_mesma_secao, 0::bigint) AS local_linhas_mesma_secao,
            COALESCE(l.local_nomes_distintos, 0::bigint) AS local_nomes_distintos,
            COALESCE(l.local_enderecos_distintos, 0::bigint) AS local_enderecos_distintos,
            COALESCE(l.coordenadas_distintas, 0::bigint) AS coordenadas_distintas,
            l.nome_local_norm,
            l.endereco_local_norm,
            g.status_vinculo AS status_atual
           FROM secoes s
             LEFT JOIN LATERAL ( SELECT count(*) AS local_linhas_mesma_secao,
                    count(DISTINCT upper(regexp_replace(TRIM(BOTH FROM lv.nm_local), '\s+'::text, ' '::text, 'g'::text))) FILTER (WHERE NULLIF(TRIM(BOTH FROM lv.nm_local), ''::text) IS NOT NULL) AS local_nomes_distintos,
                    count(DISTINCT upper(regexp_replace(TRIM(BOTH FROM lv.ds_endereco), '\s+'::text, ' '::text, 'g'::text))) FILTER (WHERE NULLIF(TRIM(BOTH FROM lv.ds_endereco), ''::text) IS NOT NULL) AS local_enderecos_distintos,
                    count(DISTINCT ROW(lv.latitude, lv.longitude)) FILTER (WHERE lv.latitude IS NOT NULL AND lv.longitude IS NOT NULL) AS coordenadas_distintas,
                    max(upper(regexp_replace(TRIM(BOTH FROM lv.nm_local), '\s+'::text, ' '::text, 'g'::text))) FILTER (WHERE NULLIF(TRIM(BOTH FROM lv.nm_local), ''::text) IS NOT NULL) AS nome_local_norm,
                    max(upper(regexp_replace(TRIM(BOTH FROM lv.ds_endereco), '\s+'::text, ' '::text, 'g'::text))) FILTER (WHERE NULLIF(TRIM(BOTH FROM lv.ds_endereco), ''::text) IS NOT NULL) AS endereco_local_norm
                   FROM tse_locais_votacao lv
                  WHERE lv.ano_eleicao = s.ano_eleicao AND lv.sg_uf = s.sg_uf AND lv.cd_municipio = s.cd_municipio AND lv.nr_zona = s.nr_zona AND lv.nr_secao = s.nr_secao) l ON true
             LEFT JOIN tse_secao_local_geo g ON g.ano_eleicao = s.ano_eleicao AND g.nr_turno = s.nr_turno AND g.sg_uf = s.sg_uf AND g.cd_municipio = s.cd_municipio AND g.nr_zona = s.nr_zona AND g.nr_secao = s.nr_secao
        )
 SELECT identidade_id,
    sq_candidato,
    ano_eleicao,
    nr_turno,
    sg_uf,
    cd_municipio,
    cd_cargo,
    cd_tipo_eleicao,
    cd_eleicao,
    nr_zona,
    nr_secao,
    votos_secao,
    linhas_resultado,
    nr_local_votacao_resultado,
    local_linhas_mesma_secao,
    local_nomes_distintos,
    local_enderecos_distintos,
    coordenadas_distintas,
    status_atual,
        CASE
            WHEN local_linhas_mesma_secao = 0 THEN 'SEM_CADASTRO_LOCAL'::text
            WHEN locais_resultado_distintos > 1 OR nomes_resultado_distintos > 1 OR enderecos_resultado_distintos > 1 OR local_nomes_distintos > 1 OR local_enderecos_distintos > 1 OR coordenadas_distintas > 1 OR nome_resultado_norm IS NOT NULL AND nome_local_norm IS NOT NULL AND nome_resultado_norm <> nome_local_norm OR endereco_resultado_norm IS NOT NULL AND endereco_local_norm IS NOT NULL AND endereco_resultado_norm <> endereco_local_norm THEN 'CONFLITO_LOCAL'::text
            WHEN local_linhas_mesma_secao > 1 THEN 'CADASTRO_DUPLICADO'::text
            WHEN coordenadas_distintas = 0 THEN 'SEM_COORDENADA'::text
            ELSE 'VINCULADO'::text
        END AS causa_pendencia
   FROM inventario;

-- vw_municipio_centroide
CREATE OR REPLACE VIEW public.vw_municipio_centroide AS
 SELECT sg_uf,
    cd_municipio,
    max(nm_municipio::text) AS nm_municipio,
    avg(latitude)::double precision AS latitude,
    avg(longitude)::double precision AS longitude,
    count(*) AS locais
   FROM tse_locais_votacao lv
  WHERE latitude IS NOT NULL AND longitude IS NOT NULL
  GROUP BY sg_uf, cd_municipio;

-- vw_perfil_demografico_zona
CREATE OR REPLACE VIEW public.vw_perfil_demografico_zona AS
 SELECT ano_eleicao,
    sg_uf,
    cd_municipio,
    nr_zona,
    ds_faixa_etaria,
    ds_genero,
    ds_grau_escolaridade,
    sum(qt_eleitores) AS qt_eleitores,
    round(sum(qt_eleitores)::numeric / NULLIF(sum(sum(qt_eleitores)) OVER (PARTITION BY ano_eleicao, sg_uf, cd_municipio, nr_zona), 0::numeric) * 100::numeric, 2) AS pct_zona
   FROM tse_perfil_eleitorado p
  GROUP BY ano_eleicao, sg_uf, cd_municipio, nr_zona, ds_faixa_etaria, ds_genero, ds_grau_escolaridade;

-- vw_perfil_municipio_rj
CREATE OR REPLACE VIEW public.vw_perfil_municipio_rj AS
 WITH pl_2022 AS (
         SELECT tse_votos_zona_candidato.nm_municipio,
            sum(tse_votos_zona_candidato.tot_votos) FILTER (WHERE tse_votos_zona_candidato.sg_partido = 'PL'::text) AS votos_pl,
            sum(tse_votos_zona_candidato.tot_votos) FILTER (WHERE tse_votos_zona_candidato.sq_candidato > 0) AS votos_validos
           FROM tse_votos_zona_candidato
          WHERE tse_votos_zona_candidato.sg_uf = 'RJ'::text AND tse_votos_zona_candidato.cd_cargo = 6 AND tse_votos_zona_candidato.ano_eleicao = 2022 AND tse_votos_zona_candidato.nr_turno = 1
          GROUP BY tse_votos_zona_candidato.nm_municipio
        ), comparecimento_2024 AS (
         SELECT tse_comparecimento_zona.nm_municipio,
            sum(tse_comparecimento_zona.qt_aptos) AS aptos,
            sum(tse_comparecimento_zona.qt_comparecimento) AS comparecimento,
            sum(tse_comparecimento_zona.qt_abstencoes) AS abstencoes
           FROM tse_comparecimento_zona
          WHERE tse_comparecimento_zona.sg_uf = 'RJ'::bpchar AND tse_comparecimento_zona.ano_eleicao = 2024 AND tse_comparecimento_zona.nr_turno = 1
          GROUP BY tse_comparecimento_zona.nm_municipio
        ), escolaridade AS (
         SELECT mc.nm_municipio,
            sum(p.qt_eleitores) FILTER (WHERE p.ds_grau_escolaridade::text = 'SUPERIOR COMPLETO'::text) AS eleitores_superior,
            sum(p.qt_eleitores) AS eleitores_total
           FROM tse_perfil_eleitorado p
             JOIN municipios_correspondencia mc ON mc.cd_municipio_tse = p.cd_municipio AND mc.sg_uf = p.sg_uf
          WHERE p.sg_uf = 'RJ'::bpchar AND p.ano_eleicao = 2024
          GROUP BY mc.nm_municipio
        )
 SELECT e.nm_municipio,
    e.eleitores_total,
    round(100.0 * e.eleitores_superior::numeric / NULLIF(e.eleitores_total, 0)::numeric, 1) AS pct_superior,
    round(100.0 * pl.votos_pl / NULLIF(pl.votos_validos, 0::numeric), 1) AS pct_pl_federal_2022,
    round(100.0 * c.abstencoes / NULLIF(c.aptos, 0::numeric), 1) AS pct_abstencao_2024
   FROM escolaridade e
     LEFT JOIN pl_2022 pl ON pl.nm_municipio = e.nm_municipio::text
     LEFT JOIN comparecimento_2024 c ON c.nm_municipio = e.nm_municipio::text;

-- vw_perfil_municipio_sp
CREATE OR REPLACE VIEW public.vw_perfil_municipio_sp AS
 SELECT cd_municipio,
    max(nm_municipio) AS nm_municipio,
    'SP'::text AS sg_uf,
    sum(qt_eleitores) AS qt_eleitores,
    sum(qt_feminino) AS qt_feminino,
    sum(qt_masculino) AS qt_masculino,
    round(100.0 * sum(qt_feminino)::numeric / NULLIF(sum(qt_eleitores), 0)::numeric, 1) AS pct_feminino,
    sum(qt_age_18_24) AS qt_jovem_18_24,
    sum(qt_age_25_34) AS qt_adulto_25_34,
    sum(qt_age_35_44) AS qt_adulto_35_44,
    sum(qt_age_45_59) AS qt_maduro_45_59,
    sum(qt_age_60_plus) AS qt_senior_60plus,
    round(100.0 * sum(qt_age_60_plus)::numeric / NULLIF(sum(qt_eleitores), 0)::numeric, 1) AS pct_senior,
    sum(qt_edu_superior) AS qt_superior,
    round(100.0 * sum(qt_edu_superior)::numeric / NULLIF(sum(qt_eleitores), 0)::numeric, 1) AS pct_superior,
    sum(qt_edu_medio) AS qt_medio,
    round(100.0 * sum(qt_edu_medio)::numeric / NULLIF(sum(qt_eleitores), 0)::numeric, 1) AS pct_medio,
    sum(qt_biometria) AS qt_biometria,
    count(nr_zona) AS total_zonas
   FROM tse_perfil_zona p
  WHERE sg_uf = 'SP'::bpchar AND ano_eleicao = 2024
  GROUP BY cd_municipio
  ORDER BY (sum(qt_eleitores)) DESC;

-- vw_potencial_eleitoral
CREATE OR REPLACE VIEW public.vw_potencial_eleitoral AS
 WITH eleitores_zona AS (
         SELECT tse_perfil_eleitorado.ano_eleicao,
            tse_perfil_eleitorado.sg_uf,
            tse_perfil_eleitorado.cd_municipio,
            tse_perfil_eleitorado.nr_zona,
            sum(tse_perfil_eleitorado.qt_eleitores) AS total_eleitores
           FROM tse_perfil_eleitorado
          GROUP BY tse_perfil_eleitorado.ano_eleicao, tse_perfil_eleitorado.sg_uf, tse_perfil_eleitorado.cd_municipio, tse_perfil_eleitorado.nr_zona
        ), votos_zona AS (
         SELECT tse_votacao_secao.ano_eleicao,
            tse_votacao_secao.nr_turno,
            tse_votacao_secao.sg_uf,
            tse_votacao_secao.cd_municipio,
            tse_votacao_secao.nr_zona,
            tse_votacao_secao.nr_candidato,
            tse_votacao_secao.nm_candidato,
            tse_votacao_secao.sg_partido,
            sum(tse_votacao_secao.qt_votos) AS total_votos
           FROM tse_votacao_secao
          WHERE tse_votacao_secao.qt_votos > 0
          GROUP BY tse_votacao_secao.ano_eleicao, tse_votacao_secao.nr_turno, tse_votacao_secao.sg_uf, tse_votacao_secao.cd_municipio, tse_votacao_secao.nr_zona, tse_votacao_secao.nr_candidato, tse_votacao_secao.nm_candidato, tse_votacao_secao.sg_partido
        ), locais_zona AS (
         SELECT tse_locais_votacao.ano_eleicao,
            tse_locais_votacao.sg_uf,
            tse_locais_votacao.cd_municipio,
            tse_locais_votacao.nr_zona,
            count(*) AS total_locais,
            avg(tse_locais_votacao.latitude) AS lat_centro,
            avg(tse_locais_votacao.longitude) AS lon_centro
           FROM tse_locais_votacao
          WHERE tse_locais_votacao.latitude IS NOT NULL
          GROUP BY tse_locais_votacao.ano_eleicao, tse_locais_votacao.sg_uf, tse_locais_votacao.cd_municipio, tse_locais_votacao.nr_zona
        )
 SELECT vz.ano_eleicao,
    vz.nr_turno,
    vz.sg_uf,
    vz.cd_municipio,
    vz.nr_zona,
    vz.nr_candidato,
    vz.nm_candidato,
    vz.sg_partido,
    vz.total_votos,
    ez.total_eleitores,
    lz.total_locais,
    lz.lat_centro,
    lz.lon_centro,
    round(vz.total_votos::numeric / NULLIF(ez.total_eleitores, 0)::numeric * 100::numeric, 2) AS taxa_penetracao_pct,
    GREATEST(ez.total_eleitores - vz.total_votos, 0::bigint) AS votos_potenciais,
        CASE
            WHEN ez.total_eleitores = 0 THEN 0
            WHEN (vz.total_votos::numeric / ez.total_eleitores::numeric) < 0.10 THEN 3
            WHEN (vz.total_votos::numeric / ez.total_eleitores::numeric) < 0.25 THEN 2
            ELSE 1
        END AS score_potencial
   FROM votos_zona vz
     LEFT JOIN eleitores_zona ez USING (ano_eleicao, sg_uf, cd_municipio, nr_zona)
     LEFT JOIN locais_zona lz USING (ano_eleicao, sg_uf, cd_municipio, nr_zona);

-- vw_prontidao_operacional_campanha
CREATE OR REPLACE VIEW public.vw_prontidao_operacional_campanha AS
 SELECT c.id AS campanha_id,
    COALESCE(m.total, 0::bigint) AS registros_midia_digital,
        CASE
            WHEN COALESCE(m.total, 0::bigint) > 0 THEN 'DADOS_DISPONIVEIS'::text
            ELSE 'NAO_IMPORTADO'::text
        END AS status_midia_digital,
    COALESCE(r.total, 0::bigint) AS resultados_rua,
        CASE
            WHEN COALESCE(r.total, 0::bigint) > 0 THEN 'DADOS_DISPONIVEIS'::text
            ELSE 'NAO_IMPORTADO'::text
        END AS status_resultados_rua,
    'NAO_IMPORTADO'::text AS status_liderancas,
    'NAO_IMPORTADO'::text AS status_agendas
   FROM campanhas c
     LEFT JOIN ( SELECT midia_testes_territoriais.campanha_id,
            count(*) AS total
           FROM midia_testes_territoriais
          GROUP BY midia_testes_territoriais.campanha_id) m ON m.campanha_id = c.id
     LEFT JOIN ( SELECT interacoes_campo.campanha_id,
            count(*) AS total
           FROM interacoes_campo
          GROUP BY interacoes_campo.campanha_id) r ON r.campanha_id = c.id;

-- vw_prontidao_territorial_campanha
CREATE OR REPLACE VIEW public.vw_prontidao_territorial_campanha AS
 SELECT c.id AS campanha_id,
    c.nome_candidato,
    c.sg_uf,
    count(DISTINCT s.id) AS score_territorios,
    count(DISTINCT l.id) FILTER (WHERE l.status = 'ativa'::text) AS liderancas_ativas,
    count(DISTINCT a.id) FILTER (WHERE a.status = 'realizada'::text) AS agendas_realizadas,
    count(DISTINCT sa.id) AS social_importacoes,
        CASE
            WHEN count(DISTINCT s.id) = 0 THEN 'SEM_SCORE'::text
            WHEN count(DISTINCT sa.id) = 0 THEN 'SEM_DADOS_DIGITAIS'::text
            WHEN count(DISTINCT l.id) FILTER (WHERE l.status = 'ativa'::text) = 0 THEN 'SEM_LIDERANCAS'::text
            WHEN count(DISTINCT a.id) FILTER (WHERE a.status = 'realizada'::text) = 0 THEN 'SEM_VALIDACAO_DE_RUA'::text
            ELSE 'PRONTO_PARA_RANQUEAMENTO_OPERACIONAL'::text
        END AS prontidao
   FROM campanhas c
     LEFT JOIN scores_territoriais s ON s.campanha_id = c.id
     LEFT JOIN liderancas l ON l.campanha_id = c.id
     LEFT JOIN agendas a ON a.campanha_id = c.id
     LEFT JOIN social_analytics sa ON sa.campanha_id = c.id
  GROUP BY c.id, c.nome_candidato, c.sg_uf;

-- vw_qa_carga_tse_candidatos
CREATE OR REPLACE VIEW public.vw_qa_carga_tse_candidatos AS
 WITH base AS (
         SELECT tse_candidatos.ano_eleicao,
            tse_candidatos.sg_uf,
            tse_candidatos.cd_municipio,
            tse_candidatos.qt_votos_nominais
           FROM tse_candidatos
          WHERE tse_candidatos.cd_cargo = ANY (ARRAY[11, 13])
        ), rep AS (
         SELECT q.ano_eleicao,
            q.sg_uf,
            max(q.freq) AS maior_repeticao_valor_grande
           FROM ( SELECT base.ano_eleicao,
                    base.sg_uf,
                    base.qt_votos_nominais,
                    count(*) AS freq
                   FROM base
                  WHERE base.qt_votos_nominais >= 1000
                  GROUP BY base.ano_eleicao, base.sg_uf, base.qt_votos_nominais
                 HAVING count(*) > 1) q
          GROUP BY q.ano_eleicao, q.sg_uf
        )
 SELECT b.ano_eleicao,
    b.sg_uf,
    count(*) AS candidatos_municipais,
    count(*) FILTER (WHERE b.cd_municipio = 0) AS sem_cd_municipio,
    COALESCE(max(r.maior_repeticao_valor_grande), 0::bigint) AS maior_repeticao_valor_grande
   FROM base b
     LEFT JOIN rep r ON r.ano_eleicao = b.ano_eleicao AND r.sg_uf = b.sg_uf
  GROUP BY b.ano_eleicao, b.sg_uf
  ORDER BY b.ano_eleicao DESC, b.sg_uf;

-- vw_radar_01_onde_estao_votos
CREATE OR REPLACE VIEW public.vw_radar_01_onde_estao_votos AS
 SELECT identidade_id,
    campanha_id,
    ano_eleicao,
    nr_turno,
    sg_uf,
    cd_municipio,
    nr_zona,
    sq_candidato,
    nm_candidato,
    votos_historicos,
    votos_validos_cargo,
    participacao_historica_pct,
    'HISTORICO_TSE'::text AS natureza_dado
   FROM vw_radar_base_zona;

-- vw_radar_02_potencial
CREATE OR REPLACE VIEW public.vw_radar_02_potencial AS
 WITH calculo AS (
         SELECT b.identidade_id,
            b.campanha_id,
            b.ano_eleicao,
            b.nr_turno,
            b.sg_uf,
            b.cd_municipio,
            b.cd_cargo,
            b.sq_candidato,
            b.nm_candidato,
            b.sg_partido,
            b.nr_zona,
            b.votos_historicos,
            b.votos_validos_cargo,
            b.concorrente_sq_candidato,
            b.concorrente_nome,
            b.concorrente_votos,
            b.eleitorado,
            b.comparecimento,
            b.abstencoes,
            b.cd_eleicao,
            b.fonte_eleitorado,
            b.secoes_historicas,
            b.secoes_geovinculadas,
            b.participacao_historica_pct,
            b.abstencao_pct,
            b.gap_principal_concorrente,
            b.semantica_resistencia,
            b.status_rua,
            b.explicacao_base,
            100.0 * b.votos_historicos::numeric / NULLIF(max(b.votos_historicos) OVER (PARTITION BY b.identidade_id), 0)::numeric AS componente_base_historica,
            COALESCE(b.abstencao_pct, 0::numeric) AS componente_mobilizacao,
            100.0 * GREATEST(COALESCE(b.eleitorado, 0::bigint) - b.votos_historicos, 0::bigint)::numeric / NULLIF(b.eleitorado, 0)::numeric AS componente_espaco_eleitoral
           FROM vw_radar_base_zona b
        )
 SELECT identidade_id,
    campanha_id,
    ano_eleicao,
    sg_uf,
    cd_municipio,
    nr_zona,
    votos_historicos,
    eleitorado,
    abstencao_pct,
    round(0.40 * COALESCE(componente_base_historica, 0::numeric) + 0.35 * COALESCE(componente_mobilizacao, 0::numeric) + 0.25 * COALESCE(componente_espaco_eleitoral, 0::numeric), 2) AS score_potencial_operacional,
    jsonb_build_object('deterministico', true, 'base_historica_peso', 0.40, 'mobilizacao_abstencao_peso', 0.35, 'espaco_eleitoral_peso', 0.25, 'base_historica', round(COALESCE(componente_base_historica, 0::numeric), 2), 'mobilizacao_abstencao', round(COALESCE(componente_mobilizacao, 0::numeric), 2), 'espaco_eleitoral', round(COALESCE(componente_espaco_eleitoral, 0::numeric), 2)) AS explicacao
   FROM calculo;

-- vw_radar_03_resistencia
CREATE OR REPLACE VIEW public.vw_radar_03_resistencia AS
 SELECT identidade_id,
    campanha_id,
    ano_eleicao,
    sg_uf,
    cd_municipio,
    nr_zona,
    votos_historicos,
    concorrente_sq_candidato,
    concorrente_nome,
    concorrente_votos,
    gap_principal_concorrente,
        CASE
            WHEN concorrente_votos > votos_historicos THEN 'RESISTENCIA_ALTA'::text
            WHEN concorrente_votos = votos_historicos THEN 'RESISTENCIA_EQUILIBRADA'::text
            ELSE 'RESISTENCIA_BAIXA'::text
        END AS classificacao_proxy,
    'PROXY_RESISTENCIA'::text AS natureza_dado,
    'Principal concorrente histórico; não é rejeição medida por pesquisa.'::text AS explicacao
   FROM vw_radar_base_zona;

-- vw_radar_04_onde_fazer_campanha
CREATE OR REPLACE VIEW public.vw_radar_04_onde_fazer_campanha AS
 SELECT p.identidade_id,
    p.campanha_id,
    p.ano_eleicao,
    p.sg_uf,
    p.cd_municipio,
    p.nr_zona,
    p.score_potencial_operacional,
    b.secoes_historicas,
    b.secoes_geovinculadas,
    b.status_rua,
        CASE
            WHEN b.status_rua = 'APTO'::text THEN 'PRIORIZAR_CONFORME_SCORE'::text
            ELSE 'NAO_RECOMENDAR_RUA_SEM_GEOVINCULO'::text
        END AS recomendacao_rua
   FROM vw_radar_02_potencial p
     JOIN vw_radar_base_zona b ON b.identidade_id = p.identidade_id AND b.nr_zona = p.nr_zona;

-- vw_radar_05_trafego
CREATE OR REPLACE VIEW public.vw_radar_05_trafego AS
 WITH midia AS (
         SELECT midia_testes_territoriais.campanha_id,
            midia_testes_territoriais.cd_municipio,
            midia_testes_territoriais.nr_zona,
            count(*) AS testes,
            sum(midia_testes_territoriais.investimento) AS investimento,
            sum(COALESCE(midia_testes_territoriais.contatos, 0)) AS contatos,
            sum(COALESCE(midia_testes_territoriais.cadastros, 0)) AS cadastros
           FROM midia_testes_territoriais
          GROUP BY midia_testes_territoriais.campanha_id, midia_testes_territoriais.cd_municipio, midia_testes_territoriais.nr_zona
        )
 SELECT p.identidade_id,
    p.campanha_id,
    p.sg_uf,
    p.cd_municipio,
    p.nr_zona,
    p.score_potencial_operacional,
    COALESCE(m.testes, 0::bigint) AS testes_registrados,
    m.investimento,
    COALESCE(m.contatos, 0::bigint) AS contatos,
    COALESCE(m.cadastros, 0::bigint) AS cadastros,
        CASE
            WHEN m.testes IS NULL THEN 'TESTE_RECOMENDADO'::text
            WHEN COALESCE(m.investimento, 0::numeric) <= 0::numeric OR (COALESCE(m.contatos, 0::bigint) + COALESCE(m.cadastros, 0::bigint)) = 0 THEN 'SEM_DADOS_ROI'::text
            ELSE 'ROI_REAL_DISPONIVEL'::text
        END AS status_trafego,
        CASE
            WHEN m.investimento > 0::numeric AND m.contatos > 0 THEN round(m.investimento / m.contatos::numeric, 2)
            ELSE NULL::numeric
        END AS custo_por_contato_real,
        CASE
            WHEN m.investimento > 0::numeric AND m.cadastros > 0 THEN round(m.investimento / m.cadastros::numeric, 2)
            ELSE NULL::numeric
        END AS custo_por_cadastro_real,
        CASE
            WHEN m.investimento > 0::numeric AND (COALESCE(m.contatos, 0::bigint) + COALESCE(m.cadastros, 0::bigint)) > 0 THEN round((COALESCE(m.contatos, 0::bigint) + COALESCE(m.cadastros, 0::bigint))::numeric / m.investimento, 6)
            ELSE NULL::numeric
        END AS roi_operacional_conversoes_por_real
   FROM vw_radar_02_potencial p
     LEFT JOIN midia m ON m.campanha_id = p.campanha_id AND m.cd_municipio = p.cd_municipio AND m.nr_zona = p.nr_zona;

-- vw_radar_06_meta_gap
CREATE OR REPLACE VIEW public.vw_radar_06_meta_gap AS
 WITH meta_atual AS (
         SELECT DISTINCT ON (metas_campanha.campanha_id) metas_campanha.campanha_id,
            metas_campanha.id AS meta_id,
            metas_campanha.cenario,
            metas_campanha.votos_meta AS meta_operacional,
            metas_campanha.atualizado_em
           FROM metas_campanha
          ORDER BY metas_campanha.campanha_id, metas_campanha.atualizado_em DESC, metas_campanha.criado_em DESC, metas_campanha.id
        ), ultima_semana AS (
         SELECT funil_campanha_semanal.campanha_id,
            max(funil_campanha_semanal.semana_inicio) AS semana_inicio
           FROM funil_campanha_semanal
          GROUP BY funil_campanha_semanal.campanha_id
        ), funil_atual AS (
         SELECT f_1.campanha_id,
            u.semana_inicio,
            sum(f_1.apoiadores_confirmados) AS apoiadores_confirmados
           FROM funil_campanha_semanal f_1
             JOIN ultima_semana u ON u.campanha_id = f_1.campanha_id AND u.semana_inicio = f_1.semana_inicio
          GROUP BY f_1.campanha_id, u.semana_inicio
        )
 SELECT i.id AS identidade_id,
    i.campanha_id,
    m.meta_id,
    m.cenario,
    m.meta_operacional,
    f.semana_inicio AS funil_semana,
    COALESCE(f.apoiadores_confirmados, 0::bigint) AS apoiadores_confirmados,
    GREATEST(COALESCE(m.meta_operacional, 0) - COALESCE(f.apoiadores_confirmados, 0::bigint), 0::bigint) AS gap_apoiadores_para_meta,
        CASE
            WHEN m.meta_id IS NULL THEN 'SEM_META'::text
            WHEN f.semana_inicio IS NULL THEN 'SEM_FUNIL'::text
            WHEN f.apoiadores_confirmados >= m.meta_operacional THEN 'META_COBERTA_POR_APOIADORES'::text
            ELSE 'EM_CONSTRUCAO'::text
        END AS status_meta,
    'APOIADORES_CONFIRMADOS; não são votos atuais nem intenção de voto.'::text AS semantica_gap
   FROM candidato_identidades_eleitorais i
     LEFT JOIN meta_atual m ON m.campanha_id = i.campanha_id
     LEFT JOIN funil_atual f ON f.campanha_id = i.campanha_id;

-- vw_radar_07_melhor_retorno
CREATE OR REPLACE VIEW public.vw_radar_07_melhor_retorno AS
 SELECT identidade_id,
    campanha_id,
    sg_uf,
    cd_municipio,
    nr_zona,
    investimento,
    contatos,
    cadastros,
    custo_por_contato_real,
    custo_por_cadastro_real,
    roi_operacional_conversoes_por_real,
        CASE
            WHEN status_trafego = 'ROI_REAL_DISPONIVEL'::text THEN 'RETORNO_MENSURADO'::text
            ELSE 'SEM_DADOS_ROI'::text
        END AS status_retorno,
    dense_rank() OVER (PARTITION BY campanha_id ORDER BY roi_operacional_conversoes_por_real DESC NULLS LAST) AS ranking_retorno_medido
   FROM vw_radar_05_trafego;

-- vw_radar_base_zona
CREATE OR REPLACE VIEW public.vw_radar_base_zona AS
 WITH votos_candidato AS (
         SELECT i.id AS identidade_id,
            i.campanha_id,
            i.ano_eleicao,
            i.nr_turno,
            i.sg_uf,
            i.cd_municipio,
            i.cd_cargo,
            i.sq_candidato,
            i.nm_candidato,
            i.sg_partido,
            v.nr_zona,
            sum(v.qt_votos) AS votos_historicos
           FROM candidato_identidades_eleitorais i
             JOIN tse_votacao_secao v ON v.sq_candidato = i.sq_candidato AND v.ano_eleicao = i.ano_eleicao AND v.nr_turno = i.nr_turno AND v.sg_uf = i.sg_uf AND v.cd_municipio = i.cd_municipio AND v.cd_cargo = i.cd_cargo
          WHERE v.qt_votos >= 0
          GROUP BY i.id, i.campanha_id, i.ano_eleicao, i.nr_turno, i.sg_uf, i.cd_municipio, i.cd_cargo, i.sq_candidato, i.nm_candidato, i.sg_partido, v.nr_zona
        ), votos_concorrentes AS (
         SELECT i.id AS identidade_id,
            v.nr_zona,
            v.sq_candidato,
            max(v.nm_candidato::text) AS nm_candidato,
            sum(v.qt_votos) AS votos
           FROM candidato_identidades_eleitorais i
             JOIN tse_votacao_secao v ON v.ano_eleicao = i.ano_eleicao AND v.nr_turno = i.nr_turno AND v.sg_uf = i.sg_uf AND v.cd_municipio = i.cd_municipio AND v.cd_cargo = i.cd_cargo
          WHERE v.qt_votos >= 0 AND v.sq_candidato IS NOT NULL AND v.sq_candidato IS DISTINCT FROM i.sq_candidato
          GROUP BY i.id, v.nr_zona, v.sq_candidato
        ), principal_concorrente AS (
         SELECT DISTINCT ON (votos_concorrentes.identidade_id, votos_concorrentes.nr_zona) votos_concorrentes.identidade_id,
            votos_concorrentes.nr_zona,
            votos_concorrentes.sq_candidato AS concorrente_sq_candidato,
            votos_concorrentes.nm_candidato AS concorrente_nome,
            votos_concorrentes.votos AS concorrente_votos
           FROM votos_concorrentes
          ORDER BY votos_concorrentes.identidade_id, votos_concorrentes.nr_zona, votos_concorrentes.votos DESC, votos_concorrentes.sq_candidato
        ), votos_totais AS (
         SELECT i.id AS identidade_id,
            v.nr_zona,
            sum(v.qt_votos) AS votos_validos_cargo
           FROM candidato_identidades_eleitorais i
             JOIN tse_votacao_secao v ON v.ano_eleicao = i.ano_eleicao AND v.nr_turno = i.nr_turno AND v.sg_uf = i.sg_uf AND v.cd_municipio = i.cd_municipio AND v.cd_cargo = i.cd_cargo
          WHERE v.qt_votos >= 0
          GROUP BY i.id, v.nr_zona
        ), comparecimento_preferido AS (
         SELECT x.identidade_id,
            x.nr_zona,
            x.qt_aptos,
            x.qt_comparecimento,
            x.qt_abstencoes,
            x.cd_eleicao,
            x.ordem
           FROM ( SELECT i.id AS identidade_id,
                    c.nr_zona,
                    c.qt_aptos,
                    c.qt_comparecimento,
                    c.qt_abstencoes,
                    c.cd_eleicao,
                    row_number() OVER (PARTITION BY i.id, c.nr_zona ORDER BY c.qt_aptos DESC, c.cd_eleicao DESC) AS ordem
                   FROM candidato_identidades_eleitorais i
                     JOIN tse_comparecimento_zona c ON c.ano_eleicao = i.ano_eleicao AND c.nr_turno = i.nr_turno AND c.sg_uf = i.sg_uf AND c.cd_municipio = i.cd_municipio AND c.st_voto_em_transito = false) x
          WHERE x.ordem = 1
        ), geovinculo AS (
         SELECT i.id AS identidade_id,
            v.nr_zona,
            count(DISTINCT v.nr_secao) AS secoes_historicas,
            count(DISTINCT v.nr_secao) FILTER (WHERE g.status_vinculo = 'VINCULADO'::text AND g.local_votacao_id IS NOT NULL) AS secoes_geovinculadas
           FROM candidato_identidades_eleitorais i
             JOIN tse_votacao_secao v ON v.sq_candidato = i.sq_candidato AND v.ano_eleicao = i.ano_eleicao AND v.nr_turno = i.nr_turno AND v.sg_uf = i.sg_uf AND v.cd_municipio = i.cd_municipio AND v.cd_cargo = i.cd_cargo
             LEFT JOIN tse_secao_local_geo g ON g.ano_eleicao = v.ano_eleicao AND g.nr_turno = v.nr_turno AND g.sg_uf = v.sg_uf AND g.cd_municipio = v.cd_municipio AND g.nr_zona = v.nr_zona AND g.nr_secao = v.nr_secao
          GROUP BY i.id, v.nr_zona
        ), base AS (
         SELECT vc.identidade_id,
            vc.campanha_id,
            vc.ano_eleicao,
            vc.nr_turno,
            vc.sg_uf,
            vc.cd_municipio,
            vc.cd_cargo,
            vc.sq_candidato,
            vc.nm_candidato,
            vc.sg_partido,
            vc.nr_zona,
            vc.votos_historicos,
            COALESCE(vt.votos_validos_cargo, 0::bigint) AS votos_validos_cargo,
            pc.concorrente_sq_candidato,
            pc.concorrente_nome,
            COALESCE(pc.concorrente_votos, 0::bigint) AS concorrente_votos,
            COALESCE(cp.qt_aptos, ez.total_eleitores) AS eleitorado,
            cp.qt_comparecimento AS comparecimento,
            cp.qt_abstencoes AS abstencoes,
            cp.cd_eleicao,
                CASE
                    WHEN cp.qt_aptos IS NOT NULL THEN 'tse_comparecimento_zona'::text
                    WHEN ez.total_eleitores IS NOT NULL THEN 'tse_eleitores_zona'::text
                    ELSE 'ausente'::text
                END AS fonte_eleitorado,
            COALESCE(g.secoes_historicas, 0::bigint) AS secoes_historicas,
            COALESCE(g.secoes_geovinculadas, 0::bigint) AS secoes_geovinculadas
           FROM votos_candidato vc
             LEFT JOIN votos_totais vt ON vt.identidade_id = vc.identidade_id AND vt.nr_zona = vc.nr_zona
             LEFT JOIN principal_concorrente pc ON pc.identidade_id = vc.identidade_id AND pc.nr_zona = vc.nr_zona
             LEFT JOIN comparecimento_preferido cp ON cp.identidade_id = vc.identidade_id AND cp.nr_zona = vc.nr_zona
             LEFT JOIN tse_eleitores_zona ez ON ez.ano_eleicao = vc.ano_eleicao AND ez.sg_uf = vc.sg_uf::text AND ez.cd_municipio = vc.cd_municipio AND ez.nr_zona = vc.nr_zona
             LEFT JOIN geovinculo g ON g.identidade_id = vc.identidade_id AND g.nr_zona = vc.nr_zona
        )
 SELECT identidade_id,
    campanha_id,
    ano_eleicao,
    nr_turno,
    sg_uf,
    cd_municipio,
    cd_cargo,
    sq_candidato,
    nm_candidato,
    sg_partido,
    nr_zona,
    votos_historicos,
    votos_validos_cargo,
    concorrente_sq_candidato,
    concorrente_nome,
    concorrente_votos,
    eleitorado,
    comparecimento,
    abstencoes,
    cd_eleicao,
    fonte_eleitorado,
    secoes_historicas,
    secoes_geovinculadas,
    round(100.0 * votos_historicos::numeric / NULLIF(votos_validos_cargo, 0)::numeric, 4) AS participacao_historica_pct,
    round(100.0 * abstencoes::numeric / NULLIF(eleitorado, 0)::numeric, 2) AS abstencao_pct,
    votos_historicos - concorrente_votos AS gap_principal_concorrente,
    'PROXY_RESISTENCIA'::text AS semantica_resistencia,
        CASE
            WHEN secoes_historicas > 0 AND secoes_geovinculadas = secoes_historicas THEN 'APTO'::text
            ELSE 'NAO_APTO'::text
        END AS status_rua,
    jsonb_build_object('fonte_votos', 'tse_votacao_secao', 'fonte_eleitorado', fonte_eleitorado, 'resistencia', 'proxy pelo principal concorrente; não é pesquisa de rejeição', 'rua', 'APTO somente quando todas as seções históricas possuem geovínculo canônico') AS explicacao_base
   FROM base b;

-- vw_radar_mapa_locais
CREATE OR REPLACE VIEW public.vw_radar_mapa_locais AS
 SELECT i.id AS identidade_id,
    i.campanha_id,
    i.ano_eleicao,
    i.nr_turno,
    i.sg_uf,
    i.cd_municipio,
    v.nr_zona,
    g.local_votacao_id,
    max(l.nm_local::text) AS nm_local,
    max(l.ds_endereco) AS ds_endereco,
    max(l.latitude) AS latitude,
    max(l.longitude) AS longitude,
    count(DISTINCT v.nr_secao)::integer AS secoes,
    sum(v.qt_votos) AS votos_historicos,
    'GEO_CANONICO'::text AS natureza_dado
   FROM candidato_identidades_eleitorais i
     JOIN tse_votacao_2024 v ON v.ano_eleicao = i.ano_eleicao AND v.nr_turno = i.nr_turno AND v.sg_uf = i.sg_uf AND v.cd_municipio = i.cd_municipio AND v.cd_cargo = i.cd_cargo AND v.sq_candidato = i.sq_candidato
     JOIN tse_secao_local_geo g ON g.ano_eleicao = v.ano_eleicao AND g.nr_turno = v.nr_turno AND g.sg_uf = v.sg_uf AND g.cd_municipio = v.cd_municipio AND g.nr_zona = v.nr_zona AND g.nr_secao = v.nr_secao AND g.status_vinculo = 'VINCULADO'::text
     JOIN tse_locais_votacao l ON l.id = g.local_votacao_id
  WHERE l.latitude IS NOT NULL AND l.longitude IS NOT NULL
  GROUP BY i.id, i.campanha_id, i.ano_eleicao, i.nr_turno, i.sg_uf, i.cd_municipio, v.nr_zona, g.local_votacao_id;

-- vw_ranking_territorial
CREATE OR REPLACE VIEW public.vw_ranking_territorial AS
 WITH votos_por_mun AS (
         SELECT tse_votacao_secao.ano_eleicao,
            tse_votacao_secao.nr_turno,
            tse_votacao_secao.sg_uf,
            tse_votacao_secao.cd_municipio,
            tse_votacao_secao.nr_candidato,
            tse_votacao_secao.nm_candidato,
            tse_votacao_secao.sg_partido,
            sum(tse_votacao_secao.qt_votos) AS total_votos
           FROM tse_votacao_secao
          WHERE tse_votacao_secao.qt_votos > 0
          GROUP BY tse_votacao_secao.ano_eleicao, tse_votacao_secao.nr_turno, tse_votacao_secao.sg_uf, tse_votacao_secao.cd_municipio, tse_votacao_secao.nr_candidato, tse_votacao_secao.nm_candidato, tse_votacao_secao.sg_partido
        ), total_mun AS (
         SELECT votos_por_mun.ano_eleicao,
            votos_por_mun.nr_turno,
            votos_por_mun.sg_uf,
            votos_por_mun.cd_municipio,
            sum(votos_por_mun.total_votos) AS votos_validos
           FROM votos_por_mun
          GROUP BY votos_por_mun.ano_eleicao, votos_por_mun.nr_turno, votos_por_mun.sg_uf, votos_por_mun.cd_municipio
        )
 SELECT v.ano_eleicao,
    v.nr_turno,
    v.sg_uf,
    v.cd_municipio,
    v.nr_candidato,
    v.nm_candidato,
    v.sg_partido,
    v.total_votos,
    t.votos_validos AS total_municipio,
    round(v.total_votos::numeric / NULLIF(t.votos_validos, 0::numeric) * 100::numeric, 2) AS pct_votos,
    rank() OVER (PARTITION BY v.ano_eleicao, v.nr_turno, v.sg_uf, v.cd_municipio ORDER BY v.total_votos DESC) AS posicao
   FROM votos_por_mun v
     JOIN total_mun t USING (ano_eleicao, nr_turno, sg_uf, cd_municipio);

-- vw_receptividade_proxy_sp
CREATE OR REPLACE VIEW public.vw_receptividade_proxy_sp AS
 WITH partido_scores AS (
         SELECT t.sg_partido,
            t.score
           FROM ( VALUES ('SOLIDARIEDADE'::text,100), ('PODE'::text,75), ('REPUBLICANOS'::text,70), ('MDB'::text,65), ('PSD'::text,65), ('PP'::text,60), ('PSDB'::text,55), ('PATRIOTA'::text,60), ('CIDADANIA'::text,55), ('AVANTE'::text,50), ('DC'::text,45), ('PRD'::text,50), ('AGIR'::text,45), ('PMB'::text,40), ('PMN'::text,38), ('PROS'::text,42), ('PSC'::text,45), ('PTB'::text,40)) t(sg_partido, score)
        ), votos_proxy AS (
         SELECT v.cd_municipio,
            v.nr_zona,
            sum(v.qt_votos::numeric * ps.score::numeric / 100.0) AS votos_ponderados,
            sum(v.qt_votos) AS votos_brutos,
            count(DISTINCT v.sg_partido) AS partidos_presentes
           FROM tse_votacao_secao v
             JOIN partido_scores ps ON ps.sg_partido = v.sg_partido::text
          WHERE v.sg_uf = 'SP'::bpchar AND v.ano_eleicao = 2024 AND v.qt_votos > 0
          GROUP BY v.cd_municipio, v.nr_zona
        ), max_ref AS (
         SELECT max(votos_proxy.votos_ponderados) AS max_vp
           FROM votos_proxy
        )
 SELECT vp.cd_municipio,
    vp.nr_zona,
    vp.votos_ponderados,
    vp.votos_brutos,
    vp.partidos_presentes,
    round(100.0 * vp.votos_ponderados / NULLIF(mr.max_vp, 0::numeric), 2) AS score_receptividade,
        CASE
            WHEN (100.0 * vp.votos_ponderados / NULLIF(mr.max_vp, 0::numeric)) >= 70::numeric THEN 'ALTO'::text
            WHEN (100.0 * vp.votos_ponderados / NULLIF(mr.max_vp, 0::numeric)) >= 40::numeric THEN 'MEDIO'::text
            WHEN (100.0 * vp.votos_ponderados / NULLIF(mr.max_vp, 0::numeric)) >= 15::numeric THEN 'BAIXO'::text
            ELSE 'MUITO_BAIXO'::text
        END AS classificacao
   FROM votos_proxy vp
     CROSS JOIN max_ref mr
  ORDER BY (round(100.0 * vp.votos_ponderados / NULLIF(mr.max_vp, 0::numeric), 2)) DESC;

-- vw_receptividade_proxy_sp_municipal
CREATE OR REPLACE VIEW public.vw_receptividade_proxy_sp_municipal AS
 SELECT cd_municipio,
    round(avg(score_receptividade), 2) AS score_medio,
    max(score_receptividade) AS score_max,
    sum(votos_brutos) AS total_votos_proxy,
    count(nr_zona) AS total_zonas,
        CASE
            WHEN avg(score_receptividade) >= 70::numeric THEN 'ALTO'::text
            WHEN avg(score_receptividade) >= 40::numeric THEN 'MEDIO'::text
            WHEN avg(score_receptividade) >= 15::numeric THEN 'BAIXO'::text
            ELSE 'MUITO_BAIXO'::text
        END AS classificacao
   FROM vw_receptividade_proxy_sp
  GROUP BY cd_municipio
  ORDER BY (round(avg(score_receptividade), 2)) DESC;

-- vw_receptividade_ranking_sp
CREATE OR REPLACE VIEW public.vw_receptividade_ranking_sp AS
 SELECT m.cd_municipio,
    max(l.nm_municipio::text) AS nm_municipio,
    max(l.latitude) AS latitude,
    max(l.longitude) AS longitude,
    m.score_medio,
    m.score_max,
    m.total_votos_proxy,
    m.total_zonas,
    m.classificacao,
    row_number() OVER (ORDER BY m.score_medio DESC) AS ranking
   FROM vw_receptividade_proxy_sp_municipal m
     LEFT JOIN tse_locais_votacao l ON l.cd_municipio = m.cd_municipio AND l.sg_uf = 'SP'::bpchar AND l.ano_eleicao = 2024
  GROUP BY m.cd_municipio, m.score_medio, m.score_max, m.total_votos_proxy, m.total_zonas, m.classificacao
  ORDER BY m.score_medio DESC;

-- vw_resultado_zona
CREATE OR REPLACE VIEW public.vw_resultado_zona AS
 SELECT ano_eleicao,
    nr_turno,
    sg_uf,
    cd_municipio,
    nr_zona,
    nr_candidato,
    nm_candidato,
    sg_partido,
    sum(qt_votos) AS total_votos,
    count(DISTINCT nr_secao) AS total_secoes
   FROM tse_votacao_secao v
  WHERE qt_votos > 0
  GROUP BY ano_eleicao, nr_turno, sg_uf, cd_municipio, nr_zona, nr_candidato, nm_candidato, sg_partido;

-- vw_resumo_municipal
CREATE OR REPLACE VIEW public.vw_resumo_municipal AS
 WITH v AS (
         SELECT tse_votacao_secao.sg_uf,
            tse_votacao_secao.cd_municipio,
            tse_votacao_secao.ano_eleicao,
            count(DISTINCT tse_votacao_secao.nr_zona) AS zonas,
            count(DISTINCT tse_votacao_secao.nr_secao) AS secoes,
            sum(tse_votacao_secao.qt_votos) AS total_votos_validos
           FROM tse_votacao_secao
          WHERE tse_votacao_secao.qt_votos > 0
          GROUP BY tse_votacao_secao.sg_uf, tse_votacao_secao.cd_municipio, tse_votacao_secao.ano_eleicao
        ), e AS (
         SELECT tse_perfil_eleitorado.sg_uf,
            tse_perfil_eleitorado.cd_municipio,
            tse_perfil_eleitorado.ano_eleicao,
            sum(tse_perfil_eleitorado.qt_eleitores) AS total_eleitores
           FROM tse_perfil_eleitorado
          GROUP BY tse_perfil_eleitorado.sg_uf, tse_perfil_eleitorado.cd_municipio, tse_perfil_eleitorado.ano_eleicao
        ), l AS (
         SELECT tse_locais_votacao.sg_uf,
            tse_locais_votacao.cd_municipio,
            tse_locais_votacao.ano_eleicao,
            count(*) AS locais,
            count(*) FILTER (WHERE tse_locais_votacao.latitude IS NOT NULL) AS locais_georreferenciados,
            tse_locais_votacao.nm_municipio
           FROM tse_locais_votacao
          GROUP BY tse_locais_votacao.sg_uf, tse_locais_votacao.cd_municipio, tse_locais_votacao.ano_eleicao, tse_locais_votacao.nm_municipio
        )
 SELECT v.sg_uf,
    v.cd_municipio,
    l.nm_municipio,
    v.ano_eleicao,
    v.zonas,
    v.secoes,
    l.locais,
    l.locais_georreferenciados,
    e.total_eleitores,
    v.total_votos_validos,
    round(v.total_votos_validos::numeric / NULLIF(e.total_eleitores, 0)::numeric * 100::numeric, 1) AS comparecimento_pct
   FROM v
     LEFT JOIN e USING (sg_uf, cd_municipio, ano_eleicao)
     LEFT JOIN l USING (sg_uf, cd_municipio, ano_eleicao);

-- vw_rj_afinidade_pl_zona
CREATE OR REPLACE VIEW public.vw_rj_afinidade_pl_zona AS
 WITH p AS (
         SELECT f.cd_municipio,
            f.nm_municipio,
            f.nr_zona,
            f.votos_federal_2022,
            f.votos_pl_federal_2022,
            f.pl_federal_2022_pct,
            f.votos_vereador_2024,
            f.votos_pl_vereador_2024,
            f.pl_vereador_2024_pct,
            f.eleitorado_2024,
            f.comparecimento_2024,
            f.abstencoes_2024,
            f.abstencao_2024_pct,
            f.eleitores_35_mais,
            f.idade_35_mais_pct,
            f.eleitores_superior,
            f.superior_pct,
            f.secoes_2024,
            f.eleitores_por_secao,
            f.principal_federal_sq_candidato,
            f.principal_federal_nome,
            f.principal_federal_votos,
            f.principal_federal_pct,
            f.fonte,
            f.atualizado_em,
            percent_rank() OVER (ORDER BY f.pl_federal_2022_pct) AS pr_federal,
            percent_rank() OVER (ORDER BY f.pl_vereador_2024_pct) AS pr_vereador
           FROM mv_rj_features_zona f
        ), s AS (
         SELECT p.cd_municipio,
            p.nm_municipio,
            p.nr_zona,
            p.votos_federal_2022,
            p.votos_pl_federal_2022,
            p.pl_federal_2022_pct,
            p.votos_vereador_2024,
            p.votos_pl_vereador_2024,
            p.pl_vereador_2024_pct,
            p.eleitorado_2024,
            p.comparecimento_2024,
            p.abstencoes_2024,
            p.abstencao_2024_pct,
            p.eleitores_35_mais,
            p.idade_35_mais_pct,
            p.eleitores_superior,
            p.superior_pct,
            p.secoes_2024,
            p.eleitores_por_secao,
            p.principal_federal_sq_candidato,
            p.principal_federal_nome,
            p.principal_federal_votos,
            p.principal_federal_pct,
            p.fonte,
            p.atualizado_em,
            p.pr_federal,
            p.pr_vereador,
            round((100.0::double precision * (0.5::double precision * p.pr_federal + 0.5::double precision * p.pr_vereador))::numeric, 2) AS score_afinidade_pl
           FROM p
        )
 SELECT s.cd_municipio,
    COALESCE(mc.nm_municipio, s.nm_municipio::character varying) AS nm_municipio,
    s.nr_zona,
    s.pl_federal_2022_pct,
    s.pl_vereador_2024_pct,
    s.score_afinidade_pl,
    row_number() OVER (ORDER BY s.score_afinidade_pl DESC, s.cd_municipio, s.nr_zona) AS ranking_afinidade,
        CASE
            WHEN cume_dist() OVER (ORDER BY s.score_afinidade_pl DESC) <= 0.10::double precision THEN 'ALTA'::text
            WHEN cume_dist() OVER (ORDER BY s.score_afinidade_pl DESC) <= 0.40::double precision THEN 'MEDIA'::text
            ELSE 'BAIXA'::text
        END AS faixa_afinidade,
    'ALTA'::text AS qualidade_dados,
    'MEDIA'::text AS confianca_preditiva,
    jsonb_build_object('formula', '50% percentil do share PL deputado federal 2022 + 50% percentil do share PL vereador 2024', 'limite', 'afinidade partidária observada; não equivale a voto em Ricardo') AS explicacao,
    CURRENT_DATE AS atualizado_em
   FROM s
     LEFT JOIN municipios_correspondencia mc ON mc.cd_municipio_tse = s.cd_municipio AND mc.sg_uf = 'RJ'::bpchar;

-- vw_rj_auditoria_cobertura
CREATE OR REPLACE VIEW public.vw_rj_auditoria_cobertura AS
 WITH fontes AS (
         SELECT 'votacao_secao'::text AS fonte,
            tse_votacao_secao.ano_eleicao,
            count(*) AS registros,
            count(DISTINCT tse_votacao_secao.cd_municipio)::integer AS municipios,
            count(DISTINCT ROW(tse_votacao_secao.cd_municipio, tse_votacao_secao.nr_zona))::integer AS zonas
           FROM tse_votacao_secao
          WHERE tse_votacao_secao.sg_uf = 'RJ'::bpchar AND (tse_votacao_secao.ano_eleicao = ANY (ARRAY[2022, 2024])) AND tse_votacao_secao.nr_turno = 1
          GROUP BY tse_votacao_secao.ano_eleicao
        UNION ALL
         SELECT 'perfil_zona'::text,
            tse_perfil_zona.ano_eleicao,
            count(*) AS count,
            count(DISTINCT tse_perfil_zona.cd_municipio) AS count,
            count(DISTINCT ROW(tse_perfil_zona.cd_municipio, tse_perfil_zona.nr_zona)) AS count
           FROM tse_perfil_zona
          WHERE tse_perfil_zona.sg_uf = 'RJ'::bpchar AND (tse_perfil_zona.ano_eleicao = ANY (ARRAY[2022, 2024]))
          GROUP BY tse_perfil_zona.ano_eleicao
        UNION ALL
         SELECT 'comparecimento_zona'::text,
            tse_comparecimento_zona.ano_eleicao,
            count(*) AS count,
            count(DISTINCT tse_comparecimento_zona.cd_municipio) AS count,
            count(DISTINCT ROW(tse_comparecimento_zona.cd_municipio, tse_comparecimento_zona.nr_zona)) AS count
           FROM tse_comparecimento_zona
          WHERE tse_comparecimento_zona.sg_uf = 'RJ'::bpchar AND (tse_comparecimento_zona.ano_eleicao = 2022 AND tse_comparecimento_zona.cd_eleicao = 546 OR tse_comparecimento_zona.ano_eleicao = 2024 AND tse_comparecimento_zona.cd_eleicao = 619) AND tse_comparecimento_zona.cd_tipo_eleicao = 2 AND tse_comparecimento_zona.nr_turno = 1 AND tse_comparecimento_zona.st_voto_em_transito = false
          GROUP BY tse_comparecimento_zona.ano_eleicao
        )
 SELECT fonte,
    ano_eleicao,
    registros,
    municipios,
    zonas,
    municipios = 92 AND zonas = 183 AND (fonte <> 'comparecimento_zona'::text OR registros = 183) AS cobertura_aprovada,
        CASE
            WHEN municipios <> 92 OR zonas <> 183 OR fonte = 'comparecimento_zona'::text AND registros <> 183 THEN 'BLOQUEADO_COBERTURA_INCOMPLETA'::text
            WHEN fonte = 'votacao_secao'::text THEN 'APROVADO_COM_RESTRICAO_LINEAGE'::text
            ELSE 'APROVADO'::text
        END AS status,
    CURRENT_DATE AS auditado_em
   FROM fontes;

-- vw_rj_decisao_territorial
CREATE OR REPLACE VIEW public.vw_rj_decisao_territorial AS
 SELECT a.cd_municipio,
    a.nm_municipio,
    a.nr_zona,
    a.score_afinidade_pl,
    a.ranking_afinidade,
    a.faixa_afinidade,
    o.score_oportunidade,
    o.ranking_oportunidade,
    o.faixa_oportunidade,
        CASE
            WHEN a.cd_municipio = 58530 AND a.nr_zona = 55 THEN 'BASE_COMPROVADA_DEFENDER'::text
            WHEN a.faixa_afinidade = 'ALTA'::text AND o.faixa_oportunidade = 'ALTA'::text THEN 'PRIORIDADE_VALIDACAO'::text
            WHEN a.faixa_afinidade = 'ALTA'::text THEN 'DEFESA_OU_EXPANSAO_PARTIDARIA'::text
            WHEN o.faixa_oportunidade = 'ALTA'::text THEN 'TESTAR_RECEPTIVIDADE'::text
            WHEN a.faixa_afinidade = 'BAIXA'::text AND o.faixa_oportunidade = 'BAIXA'::text THEN 'ADIAR'::text
            ELSE 'MANTER_EM_OBSERVACAO'::text
        END AS decisao,
        CASE
            WHEN a.cd_municipio = 58530 AND a.nr_zona = 55 THEN 1
            WHEN a.faixa_afinidade = 'ALTA'::text AND o.faixa_oportunidade = 'ALTA'::text THEN 1
            WHEN a.faixa_afinidade = 'ALTA'::text OR o.faixa_oportunidade = 'ALTA'::text THEN 2
            WHEN a.faixa_afinidade = 'MEDIA'::text OR o.faixa_oportunidade = 'MEDIA'::text THEN 3
            ELSE 4
        END AS prioridade_operacional,
    'SEM_DADOS'::text AS status_midia,
    'SEM_DADOS'::text AS status_lideranca,
    'SEM_DADOS'::text AS status_logistica,
    'MEDIA'::text AS confianca_preditiva,
    jsonb_build_object('regra', 'voto próprio comprovado prevalece; fora da base, afinidade e oportunidade permanecem separados', 'bloqueio', 'rua, mídia e orçamento exigem testes, liderança e logística cadastrados') AS explicacao,
    CURRENT_DATE AS atualizado_em
   FROM vw_rj_afinidade_pl_zona a
     JOIN vw_rj_oportunidade_zona o USING (cd_municipio, nr_zona);

-- vw_rj_dna_ricardo
CREATE OR REPLACE VIEW public.vw_rj_dna_ricardo AS
 SELECT cd_municipio,
    nm_municipio,
    nr_zona,
    votos_federal_2022,
    votos_pl_federal_2022,
    pl_federal_2022_pct,
    votos_vereador_2024,
    votos_pl_vereador_2024,
    pl_vereador_2024_pct,
    eleitorado_2024,
    comparecimento_2024,
    abstencoes_2024,
    abstencao_2024_pct,
    eleitores_35_mais,
    idade_35_mais_pct,
    eleitores_superior,
    superior_pct,
    secoes_2024,
    eleitores_por_secao,
    principal_federal_sq_candidato,
    principal_federal_nome,
    principal_federal_votos,
    principal_federal_pct,
    fonte,
    atualizado_em,
    6152 AS votos_ricardo_2024,
    'HISTORICO_PROPRIO_MARICA_2024'::text AS natureza,
    'MEDIA'::text AS confianca_modelagem,
    jsonb_build_object('limite', 'uma única zona com voto próprio; DNA é referência operacional, não inferência causal', 'identidade', 'sq_candidato + ano + turno + UF + município + cargo', 'digital', 'não incorporado ao score enquanto não houver dado territorial auditado') AS limitacoes
   FROM mv_rj_features_zona f
  WHERE cd_municipio = 58530 AND nr_zona = 55;

-- vw_rj_oportunidade_zona
CREATE OR REPLACE VIEW public.vw_rj_oportunidade_zona AS
 WITH base AS (
         SELECT f.cd_municipio,
            COALESCE(mc.nm_municipio, f.nm_municipio::character varying) AS nm_municipio,
            f.nr_zona,
            f.eleitorado_2024,
            p22.qt_eleitores AS eleitorado_2022,
            f.abstencao_2024_pct,
            round(100.0 * (f.eleitorado_2024 - p22.qt_eleitores)::numeric / NULLIF(p22.qt_eleitores, 0)::numeric, 4) AS crescimento_eleitorado_pct
           FROM mv_rj_features_zona f
             JOIN tse_perfil_zona p22 ON p22.sg_uf = 'RJ'::bpchar AND p22.ano_eleicao = 2022 AND p22.cd_municipio = f.cd_municipio AND p22.nr_zona = f.nr_zona
             LEFT JOIN municipios_correspondencia mc ON mc.cd_municipio_tse = f.cd_municipio AND mc.sg_uf = 'RJ'::bpchar
        ), percentis AS (
         SELECT b.cd_municipio,
            b.nm_municipio,
            b.nr_zona,
            b.eleitorado_2024,
            b.eleitorado_2022,
            b.abstencao_2024_pct,
            b.crescimento_eleitorado_pct,
            percent_rank() OVER (ORDER BY b.abstencao_2024_pct) AS pr_abstencao,
            percent_rank() OVER (ORDER BY b.crescimento_eleitorado_pct) AS pr_crescimento
           FROM base b
        ), scored AS (
         SELECT p.cd_municipio,
            p.nm_municipio,
            p.nr_zona,
            p.eleitorado_2024,
            p.eleitorado_2022,
            p.abstencao_2024_pct,
            p.crescimento_eleitorado_pct,
            p.pr_abstencao,
            p.pr_crescimento,
            round((100.0::double precision * (0.6::double precision * p.pr_abstencao + 0.4::double precision * p.pr_crescimento))::numeric, 2) AS score_oportunidade
           FROM percentis p
        )
 SELECT cd_municipio,
    nm_municipio,
    nr_zona,
    eleitorado_2024,
    eleitorado_2022,
    abstencao_2024_pct,
    crescimento_eleitorado_pct,
    pr_abstencao,
    pr_crescimento,
    score_oportunidade,
    row_number() OVER (ORDER BY score_oportunidade DESC, cd_municipio, nr_zona) AS ranking_oportunidade,
        CASE
            WHEN cume_dist() OVER (ORDER BY score_oportunidade DESC) <= 0.10::double precision THEN 'ALTA'::text
            WHEN cume_dist() OVER (ORDER BY score_oportunidade DESC) <= 0.40::double precision THEN 'MEDIA'::text
            ELSE 'BAIXA'::text
        END AS faixa_oportunidade,
    'ALTA'::text AS qualidade_dados,
    'MEDIA'::text AS confianca_preditiva,
    jsonb_build_object('formula', '60% percentil de abstenção 2024 regular + 40% percentil de crescimento do eleitorado 2022-2024', 'eleicao_2024', 619, 'eleicao_2022', 546, 'limite', 'oportunidade objetiva; não mede afinidade nem intenção de voto') AS explicacao,
    CURRENT_DATE AS atualizado_em
   FROM scored s;

-- vw_rj_ranking_zona
CREATE OR REPLACE VIEW public.vw_rj_ranking_zona AS
 WITH percentis AS (
         SELECT f.cd_municipio,
            f.nm_municipio,
            f.nr_zona,
            f.votos_federal_2022,
            f.votos_pl_federal_2022,
            f.pl_federal_2022_pct,
            f.votos_vereador_2024,
            f.votos_pl_vereador_2024,
            f.pl_vereador_2024_pct,
            f.eleitorado_2024,
            f.comparecimento_2024,
            f.abstencoes_2024,
            f.abstencao_2024_pct,
            f.eleitores_35_mais,
            f.idade_35_mais_pct,
            f.eleitores_superior,
            f.superior_pct,
            f.secoes_2024,
            f.eleitores_por_secao,
            f.principal_federal_sq_candidato,
            f.principal_federal_nome,
            f.principal_federal_votos,
            f.principal_federal_pct,
            f.fonte,
            f.atualizado_em,
            percent_rank() OVER (ORDER BY f.pl_federal_2022_pct) AS pr_pl_federal,
            percent_rank() OVER (ORDER BY f.pl_vereador_2024_pct) AS pr_pl_vereador,
            percent_rank() OVER (ORDER BY f.idade_35_mais_pct) AS pr_idade,
            percent_rank() OVER (ORDER BY f.superior_pct) AS pr_superior,
            percent_rank() OVER (ORDER BY f.eleitorado_2024) AS pr_eleitorado,
            percent_rank() OVER (ORDER BY f.abstencao_2024_pct) AS pr_abstencao,
            percent_rank() OVER (ORDER BY f.principal_federal_pct) AS pr_concorrencia
           FROM mv_rj_features_zona f
        ), referencia AS (
         SELECT percentis.pr_idade,
            percentis.pr_superior
           FROM percentis
          WHERE percentis.cd_municipio = 58530 AND percentis.nr_zona = 55
        ), indices AS (
         SELECT p.cd_municipio,
            p.nm_municipio,
            p.nr_zona,
            p.votos_federal_2022,
            p.votos_pl_federal_2022,
            p.pl_federal_2022_pct,
            p.votos_vereador_2024,
            p.votos_pl_vereador_2024,
            p.pl_vereador_2024_pct,
            p.eleitorado_2024,
            p.comparecimento_2024,
            p.abstencoes_2024,
            p.abstencao_2024_pct,
            p.eleitores_35_mais,
            p.idade_35_mais_pct,
            p.eleitores_superior,
            p.superior_pct,
            p.secoes_2024,
            p.eleitores_por_secao,
            p.principal_federal_sq_candidato,
            p.principal_federal_nome,
            p.principal_federal_votos,
            p.principal_federal_pct,
            p.fonte,
            p.atualizado_em,
            p.pr_pl_federal,
            p.pr_pl_vereador,
            p.pr_idade,
            p.pr_superior,
            p.pr_eleitorado,
            p.pr_abstencao,
            p.pr_concorrencia,
            round((100.0::double precision * ((p.pr_pl_federal + p.pr_pl_vereador) / 2.0::double precision))::numeric, 2) AS ioc,
            round((100.0::double precision * (1.0::double precision - (abs(p.pr_idade - r.pr_idade) + abs(p.pr_superior - r.pr_superior)) / 2.0::double precision))::numeric, 2) AS iat,
            round((100.0::double precision * p.pr_eleitorado)::numeric, 2) AS cvp,
            round((100.0::double precision * p.pr_abstencao)::numeric, 2) AS risco,
            round((100.0::double precision * p.pr_concorrencia)::numeric, 2) AS concorrencia
           FROM percentis p
             CROSS JOIN referencia r
        ), scores AS (
         SELECT i.cd_municipio,
            i.nm_municipio,
            i.nr_zona,
            i.votos_federal_2022,
            i.votos_pl_federal_2022,
            i.pl_federal_2022_pct,
            i.votos_vereador_2024,
            i.votos_pl_vereador_2024,
            i.pl_vereador_2024_pct,
            i.eleitorado_2024,
            i.comparecimento_2024,
            i.abstencoes_2024,
            i.abstencao_2024_pct,
            i.eleitores_35_mais,
            i.idade_35_mais_pct,
            i.eleitores_superior,
            i.superior_pct,
            i.secoes_2024,
            i.eleitores_por_secao,
            i.principal_federal_sq_candidato,
            i.principal_federal_nome,
            i.principal_federal_votos,
            i.principal_federal_pct,
            i.fonte,
            i.atualizado_em,
            i.pr_pl_federal,
            i.pr_pl_vereador,
            i.pr_idade,
            i.pr_superior,
            i.pr_eleitorado,
            i.pr_abstencao,
            i.pr_concorrencia,
            i.ioc,
            i.iat,
            i.cvp,
            i.risco,
            i.concorrencia,
            round(0.35 * i.ioc + 0.25 * i.iat + 0.15 * i.cvp + 0.15 * (100::numeric - i.risco) + 0.10 * (100::numeric - i.concorrencia), 2) AS score_base,
            round(0.45 * i.ioc + 0.20 * i.iat + 0.15 * i.cvp + 0.10 * (100::numeric - i.risco) + 0.10 * (100::numeric - i.concorrencia), 2) AS score_afinidade,
            round(0.30 * i.ioc + 0.20 * i.iat + 0.25 * i.cvp + 0.15 * (100::numeric - i.risco) + 0.10 * (100::numeric - i.concorrencia), 2) AS score_expansao
           FROM indices i
        ), ranks AS (
         SELECT s.cd_municipio,
            s.nm_municipio,
            s.nr_zona,
            s.votos_federal_2022,
            s.votos_pl_federal_2022,
            s.pl_federal_2022_pct,
            s.votos_vereador_2024,
            s.votos_pl_vereador_2024,
            s.pl_vereador_2024_pct,
            s.eleitorado_2024,
            s.comparecimento_2024,
            s.abstencoes_2024,
            s.abstencao_2024_pct,
            s.eleitores_35_mais,
            s.idade_35_mais_pct,
            s.eleitores_superior,
            s.superior_pct,
            s.secoes_2024,
            s.eleitores_por_secao,
            s.principal_federal_sq_candidato,
            s.principal_federal_nome,
            s.principal_federal_votos,
            s.principal_federal_pct,
            s.fonte,
            s.atualizado_em,
            s.pr_pl_federal,
            s.pr_pl_vereador,
            s.pr_idade,
            s.pr_superior,
            s.pr_eleitorado,
            s.pr_abstencao,
            s.pr_concorrencia,
            s.ioc,
            s.iat,
            s.cvp,
            s.risco,
            s.concorrencia,
            s.score_base,
            s.score_afinidade,
            s.score_expansao,
            row_number() OVER (ORDER BY s.score_base DESC, s.cd_municipio, s.nr_zona) AS ranking_estadual,
            cume_dist() OVER (ORDER BY s.score_base DESC) AS faixa_base,
            cume_dist() OVER (ORDER BY s.score_afinidade DESC) AS faixa_afinidade,
            cume_dist() OVER (ORDER BY s.score_expansao DESC) AS faixa_expansao
           FROM scores s
        ), classes AS (
         SELECT r.cd_municipio,
            r.nm_municipio,
            r.nr_zona,
            r.votos_federal_2022,
            r.votos_pl_federal_2022,
            r.pl_federal_2022_pct,
            r.votos_vereador_2024,
            r.votos_pl_vereador_2024,
            r.pl_vereador_2024_pct,
            r.eleitorado_2024,
            r.comparecimento_2024,
            r.abstencoes_2024,
            r.abstencao_2024_pct,
            r.eleitores_35_mais,
            r.idade_35_mais_pct,
            r.eleitores_superior,
            r.superior_pct,
            r.secoes_2024,
            r.eleitores_por_secao,
            r.principal_federal_sq_candidato,
            r.principal_federal_nome,
            r.principal_federal_votos,
            r.principal_federal_pct,
            r.fonte,
            r.atualizado_em,
            r.pr_pl_federal,
            r.pr_pl_vereador,
            r.pr_idade,
            r.pr_superior,
            r.pr_eleitorado,
            r.pr_abstencao,
            r.pr_concorrencia,
            r.ioc,
            r.iat,
            r.cvp,
            r.risco,
            r.concorrencia,
            r.score_base,
            r.score_afinidade,
            r.score_expansao,
            r.ranking_estadual,
            r.faixa_base,
            r.faixa_afinidade,
            r.faixa_expansao,
                CASE
                    WHEN r.faixa_base <= 0.10::double precision THEN 'OURO'::text
                    WHEN r.faixa_base <= 0.30::double precision THEN 'PRATA'::text
                    WHEN r.faixa_base <= 0.60::double precision THEN 'BRONZE'::text
                    ELSE 'OBSERVAR'::text
                END AS classe,
                CASE
                    WHEN r.faixa_afinidade <= 0.10::double precision THEN 'OURO'::text
                    WHEN r.faixa_afinidade <= 0.30::double precision THEN 'PRATA'::text
                    WHEN r.faixa_afinidade <= 0.60::double precision THEN 'BRONZE'::text
                    ELSE 'OBSERVAR'::text
                END AS classe_afinidade,
                CASE
                    WHEN r.faixa_expansao <= 0.10::double precision THEN 'OURO'::text
                    WHEN r.faixa_expansao <= 0.30::double precision THEN 'PRATA'::text
                    WHEN r.faixa_expansao <= 0.60::double precision THEN 'BRONZE'::text
                    ELSE 'OBSERVAR'::text
                END AS classe_expansao
           FROM ranks r
        )
 SELECT c.cd_municipio,
    COALESCE(mc.nm_municipio, c.nm_municipio::character varying) AS nm_municipio,
    c.nr_zona,
    c.ranking_estadual,
    c.classe,
    c.score_base,
    c.score_afinidade,
    c.score_expansao,
    c.ioc,
    c.iat,
    c.cvp,
    c.risco,
    c.concorrencia,
    c.eleitorado_2024,
    c.abstencao_2024_pct,
    c.pl_federal_2022_pct,
    c.pl_vereador_2024_pct,
    c.idade_35_mais_pct,
    c.superior_pct,
    c.principal_federal_sq_candidato,
    c.principal_federal_nome,
    c.principal_federal_pct,
        CASE
            WHEN c.classe = c.classe_afinidade AND c.classe = c.classe_expansao THEN 'ROBUSTA'::text
            WHEN c.classe = c.classe_afinidade OR c.classe = c.classe_expansao THEN 'MODERADA'::text
            ELSE 'FRAGIL'::text
        END AS robustez,
    'MEDIA'::text AS confianca,
    jsonb_build_object('formula', 'IOC 35%; IAT 25%; CVP 15%; inverso do risco 15%; inverso da concorrência 10%', 'ioc', 'percentil médio do PL para deputado federal em 2022 e vereador em 2024', 'iat', 'semelhança de percentis de idade 35+ e ensino superior com Maricá zona 55', 'cvp', 'percentil de eleitorado da zona', 'risco', 'percentil de abstenção; maior é pior', 'concorrencia', 'percentil de concentração do principal candidato federal de 2022 (corrigido em 2026-07-29: exclui voto branco/nulo); maior é pior', 'limite', 'hipótese territorial; sem mídia, liderança, logística, renda ou pesquisa de rejeição') AS explicacao,
    c.atualizado_em
   FROM classes c
     LEFT JOIN municipios_correspondencia mc ON mc.cd_municipio_tse = c.cd_municipio AND mc.sg_uf = 'RJ'::bpchar;

-- vw_social_analytics_resumo
CREATE OR REPLACE VIEW public.vw_social_analytics_resumo AS
 SELECT s.campanha_id,
    c.nome_candidato,
    s.plataforma,
    max(s.periodo_fim) AS ultimo_periodo,
    sum(s.alcance_total) AS alcance_acumulado,
    sum(s.impressoes) AS impressoes_acumuladas,
    round(avg(s.taxa_engajamento) * 100::numeric, 2) AS taxa_engajamento_media_pct,
    sum(s.custo_total) AS investimento_total,
    count(*) AS uploads_realizados
   FROM social_analytics s
     JOIN campanhas c ON c.id = s.campanha_id
  GROUP BY s.campanha_id, c.nome_candidato, s.plataforma;

-- vw_territorio_abandonado
CREATE OR REPLACE VIEW public.vw_territorio_abandonado AS
 SELECT s.campanha_id,
    s.cd_municipio,
    s.sg_uf,
    s.score_prioridade,
    s.classificacao,
    max(a.data_hora) FILTER (WHERE a.status = ANY (ARRAY['planejada'::text, 'realizada'::text])) AS ultima_agenda,
        CASE
            WHEN max(a.data_hora) FILTER (WHERE a.status = ANY (ARRAY['planejada'::text, 'realizada'::text])) IS NULL THEN NULL::integer
            ELSE EXTRACT(day FROM now() - max(a.data_hora) FILTER (WHERE a.status = ANY (ARRAY['planejada'::text, 'realizada'::text])))::integer
        END AS dias_sem_presenca
   FROM scores_territoriais s
     LEFT JOIN agendas a ON a.campanha_id = s.campanha_id AND a.cd_municipio = s.cd_municipio::text
  GROUP BY s.campanha_id, s.cd_municipio, s.sg_uf, s.score_prioridade, s.classificacao
 HAVING s.score_prioridade >= 70::numeric AND (max(a.data_hora) FILTER (WHERE a.status = ANY (ARRAY['planejada'::text, 'realizada'::text])) IS NULL OR max(a.data_hora) FILTER (WHERE a.status = ANY (ARRAY['planejada'::text, 'realizada'::text])) < (now() - '21 days'::interval));

-- ---------- FUNCTIONS ----------

-- atualizar_incidentes_atualizado_em
CREATE OR REPLACE FUNCTION public.atualizar_incidentes_atualizado_em()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  NEW.atualizado_em = now();
  RETURN NEW;
END;
$function$;

-- atualizar_timestamp_radar_diagnosticos
CREATE OR REPLACE FUNCTION public.atualizar_timestamp_radar_diagnosticos()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  NEW.atualizado_em = now();
  RETURN NEW;
END;
$function$;

-- collector_fetch_cache_set_expiry
CREATE OR REPLACE FUNCTION public.collector_fetch_cache_set_expiry()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  new.expires_at := new.fetched_at + interval '24 hours';
  return new;
end;
$function$;

-- consume_campaign_usage
CREATE OR REPLACE FUNCTION public.consume_campaign_usage(p_campaign_id uuid, p_metric text, p_amount integer DEFAULT 1)
 RETURNS TABLE(allowed boolean, used integer, limit_value integer, remaining integer, plan_code text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_owner UUID;
  v_period DATE := date_trunc('month', CURRENT_DATE)::DATE;
  v_plan TEXT;
  v_limits JSONB;
  v_limit INTEGER;
  v_used INTEGER;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Usuario nao autenticado'; END IF;
  IF p_amount < 1 OR p_amount > 1000 THEN RAISE EXCEPTION 'Quantidade invalida'; END IF;
  IF NOT user_has_campaign_access(p_campaign_id) THEN RAISE EXCEPTION 'Sem acesso'; END IF;

  SELECT user_id INTO v_owner FROM campanhas WHERE id = p_campaign_id;
  INSERT INTO account_plans (user_id) VALUES (v_owner) ON CONFLICT (user_id) DO NOTHING;
  SELECT ap.plan_code, ap.limits INTO v_plan, v_limits
  FROM account_plans ap WHERE ap.user_id = v_owner AND ap.active = TRUE;

  IF v_plan IS NULL THEN
    RETURN QUERY SELECT FALSE, 0, 0, 0, 'inactive'::TEXT;
    RETURN;
  END IF;

  v_limit := COALESCE((v_limits ->> p_metric)::INTEGER, 0);
  INSERT INTO account_usage_monthly (user_id, period, metric, used)
  VALUES (v_owner, v_period, p_metric, 0)
  ON CONFLICT (user_id, period, metric) DO NOTHING;

  SELECT a.used INTO v_used FROM account_usage_monthly a
  WHERE a.user_id = v_owner AND a.period = v_period AND a.metric = p_metric
  FOR UPDATE;

  IF v_limit <= 0 OR v_used + p_amount > v_limit THEN
    RETURN QUERY SELECT FALSE, v_used, v_limit, GREATEST(v_limit - v_used, 0), v_plan;
    RETURN;
  END IF;

  UPDATE account_usage_monthly
  SET used = account_usage_monthly.used + p_amount, updated_at = NOW()
  WHERE user_id = v_owner AND period = v_period AND metric = p_metric
  RETURNING account_usage_monthly.used INTO v_used;

  INSERT INTO account_usage_alerts (user_id, period, metric, threshold, used, limit_value)
  SELECT v_owner, v_period, p_metric, threshold, v_used, v_limit
  FROM (VALUES (70), (90), (100)) AS thresholds(threshold)
  WHERE v_used * 100 >= v_limit * threshold
  ON CONFLICT (user_id, period, metric, threshold) DO NOTHING;

  RETURN QUERY SELECT TRUE, v_used, v_limit, GREATEST(v_limit - v_used, 0), v_plan;
END;
$function$;

-- exigir_reconciliacao_candidato
CREATE OR REPLACE FUNCTION public.exigir_reconciliacao_candidato(p_identidade_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE r record;
BEGIN
  SELECT * INTO r FROM public.validar_reconciliacao_candidato(p_identidade_id);
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Identidade eleitoral não encontrada: %', p_identidade_id;
  END IF;
  IF NOT r.reconciliado THEN
    RAISE EXCEPTION '%', r.erro;
  END IF;
END;
$function$;

-- fn_atualizar_cobertura
CREATE OR REPLACE FUNCTION public.fn_atualizar_cobertura()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  insert into cobertura_uf (sg_uf, dimensao, cobertura_pct, detalhe, atualizado_em)
  select sg_uf, 'coordenadas',
         round(100.0 * count(latitude) / nullif(count(*), 0), 1),
         count(latitude) || '/' || count(*) || ' locais', now()
  from tse_locais_votacao group by sg_uf
  on conflict (sg_uf, dimensao) do update
    set cobertura_pct = excluded.cobertura_pct, detalhe = excluded.detalhe, atualizado_em = now();

  insert into cobertura_uf (sg_uf, dimensao, cobertura_pct, detalhe, atualizado_em)
  select m.sg_uf, 'ibge',
         round(100.0 * count(i.cd_municipio_ibge) / nullif(count(*), 0), 1),
         count(i.cd_municipio_ibge) || '/' || count(*) || ' municipios', now()
  from ibge_municipios m left join ibge_indicadores i on i.cd_municipio_ibge = m.cd_municipio_ibge
  group by m.sg_uf
  on conflict (sg_uf, dimensao) do update
    set cobertura_pct = excluded.cobertura_pct, detalhe = excluded.detalhe, atualizado_em = now();

  insert into cobertura_uf (sg_uf, dimensao, cobertura_pct, detalhe, atualizado_em)
  select sg_uf, 'poi', case when count(*) > 0 then 100.0 else 0.0 end,
         count(*) || ' POIs', now()
  from poi_osm group by sg_uf
  on conflict (sg_uf, dimensao) do update
    set cobertura_pct = excluded.cobertura_pct, detalhe = excluded.detalhe, atualizado_em = now();

  insert into cobertura_uf (sg_uf, dimensao, cobertura_pct, detalhe, atualizado_em)
  select sg_uf, 'noticias_7d', case when count(*) >= 10 then 100.0 when count(*) > 0 then 50.0 else 0.0 end,
         count(*) || ' noticias em 7 dias', now()
  from noticias_monitoramento where coletado_at > now() - interval '7 days' group by sg_uf
  on conflict (sg_uf, dimensao) do update
    set cobertura_pct = excluded.cobertura_pct, detalhe = excluded.detalhe, atualizado_em = now();

  insert into cobertura_uf (sg_uf, dimensao, cobertura_pct, detalhe, atualizado_em)
  select sg_uf, 'tse_votacao', 100.0,
         string_agg(distinct ano_eleicao::text, ', ' order by ano_eleicao::text), now()
  from tse_votacao_secao group by sg_uf
  on conflict (sg_uf, dimensao) do update
    set cobertura_pct = excluded.cobertura_pct, detalhe = excluded.detalhe, atualizado_em = now();
end $function$;

-- fn_calcular_scores
CREATE OR REPLACE FUNCTION public.fn_calcular_scores(p_campanha_id uuid, p_cd_municipio integer)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
begin
  raise exception 'fn_calcular_scores desativada: use vw_radar_02_potencial e as respostas canonicas do Radar.' using errcode = '0A000';
end;
$function$;

-- fn_cron_relatorio_semanal
CREATE OR REPLACE FUNCTION public.fn_cron_relatorio_semanal()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c record;
begin
  for c in select id from campanhas where status = 'ativa' loop
    perform public.fn_gerar_relatorio_semanal(c.id, date_trunc('week', current_date)::date);
  end loop;
end $function$;

-- fn_cron_situacao_diaria
CREATE OR REPLACE FUNCTION public.fn_cron_situacao_diaria()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_key text;
begin
  select decrypted_secret into v_key
  from vault.decrypted_secrets where name = 'service_role_key' limit 1;
  if v_key is null then
    raise warning 'vault: service_role_key ausente — cron situacao-diaria abortado';
    return;
  end if;
  perform net.http_post(
    url := 'https://oshiovjmopuyrxzborli.supabase.co/functions/v1/situacao-diaria',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || v_key,
      'apikey', v_key),
    body := '{}'::jsonb,
    timeout_milliseconds := 120000);
end $function$;

-- fn_decompor_meta
CREATE OR REPLACE FUNCTION public.fn_decompor_meta(p_campanha_id uuid, p_votos_total integer)
 RETURNS TABLE(cd_municipio text, nome_municipio text, peso numeric, votos_meta integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
#variable_conflict use_column
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role'
     and not public.user_has_campaign_access(p_campanha_id) then
    raise exception 'Campanha nao encontrada ou sem acesso';
  end if;

  return query
  with base as (
    select s.cd_municipio::text as cd_municipio,
           coalesce(mc.nm_municipio::text, s.cd_municipio::text) as nome,
           sum(greatest(coalesce(s.ioc, 0), 1)) * max(greatest(coalesce(e.eleitores, 1), 1)) as peso_bruto
    from scores_territoriais s
    left join municipios_correspondencia mc on mc.cd_municipio_tse::text = s.cd_municipio::text
    left join tse_eleitores_municipio e on e.cd_municipio = s.cd_municipio::text
    where s.campanha_id = p_campanha_id
    group by s.cd_municipio, coalesce(mc.nm_municipio::text, s.cd_municipio::text)
  ), norm as (
    select *, peso_bruto / nullif(sum(peso_bruto) over (), 0) as peso from base
  )
  select cd_municipio, nome, round(peso, 4),
         round(p_votos_total * peso)::integer
  from norm order by peso desc;
end;
$function$;

-- fn_dossie_candidato
CREATE OR REPLACE FUNCTION public.fn_dossie_candidato(p_campanha_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_campanha public.campanhas%rowtype;
  v_cd_cargo integer;
  v_ano_eleicao smallint;
  v_scores_count integer := 0;
  v_scores_uf_count integer := 0;
  v_scores_rj_count integer := 0;
  v_ibge_count integer := 0;
  v_ibge_total_top integer := 0;
  v_poi_count integer := 0;
  v_poi_municipios integer := 0;
  v_noticias_count integer := 0;
  v_social_count integer := 0;
  v_reputation_count integer := 0;
  v_mun_uf_esperado integer := 0;
  v_lacunas text[] := array[]::text[];
  v_dossie jsonb;
  v_hash text;
begin
  select *
  into v_campanha
  from public.campanhas
  where id = p_campanha_id;

  if not found then
    raise exception 'Campanha nao encontrada';
  end if;

  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role'
     and not public.user_has_campaign_access(p_campanha_id) then
    raise exception 'Campanha nao encontrada ou sem acesso';
  end if;

  select d.cd_cargo
  into v_cd_cargo
  from public.dim_cargo_eleitoral d
  where lower(d.ds_cargo) = lower(v_campanha.cargo)
  limit 1;

  if v_cd_cargo is null then
    v_lacunas := array_append(v_lacunas, 'cargo_eleitoral_nao_mapeado');
  end if;

  -- Ano-base do bloco eleitoral do dossiê (alinha com M-075)
  v_ano_eleicao := case
    when v_cd_cargo in (11, 13) then 2024
    else 2022
  end;

  select count(*)
  into v_scores_count
  from public.scores_territoriais s
  where s.campanha_id = p_campanha_id;

  select count(distinct s.cd_municipio)
  into v_scores_uf_count
  from public.scores_territoriais s
  where s.campanha_id = p_campanha_id
    and s.sg_uf = v_campanha.sg_uf;

  select count(distinct s.cd_municipio)
  into v_scores_rj_count
  from public.scores_territoriais s
  where s.campanha_id = p_campanha_id
    and s.sg_uf = 'RJ';

  -- Municípios esperados na UF (via correspondência TSE↔IBGE)
  select count(*)
  into v_mun_uf_esperado
  from public.municipios_correspondencia mc
  where mc.sg_uf = v_campanha.sg_uf;

  -- IBGE no top30: join por CÓDIGO TSE→IBGE
  with municipios_prioritarios as (
    select s.cd_municipio
    from public.scores_territoriais s
    where s.campanha_id = p_campanha_id
    order by s.score_prioridade desc nulls last, s.cd_municipio
    limit 30
  )
  select
    count(*)::integer,
    count(*) filter (
      where ii.renda_media is not null
         or ii.pib_per_capita is not null
         or ii.populacao_estimada is not null
    )::integer
  into v_ibge_total_top, v_ibge_count
  from municipios_prioritarios mp
  left join public.municipios_correspondencia mc
    on mc.cd_municipio_tse = mp.cd_municipio
   and mc.sg_uf = v_campanha.sg_uf
  left join lateral (
    select ii.*
    from public.ibge_indicadores ii
    where ii.cd_municipio_ibge = mc.cd_municipio_ibge
    order by ii.ano desc
    limit 1
  ) ii on true;

  with municipios_prioritarios as (
    select s.cd_municipio
    from public.scores_territoriais s
    where s.campanha_id = p_campanha_id
    order by s.score_prioridade desc nulls last, s.cd_municipio
    limit 30
  )
  select
    count(*)::integer,
    count(distinct p.cd_municipio)::integer
  into v_poi_count, v_poi_municipios
  from public.poi_osm p
  join municipios_prioritarios mp
    on mp.cd_municipio = p.cd_municipio
  where p.sg_uf = v_campanha.sg_uf;

  select count(*)
  into v_noticias_count
  from public.noticias_monitoramento n
  where n.sg_uf in (v_campanha.sg_uf::text, 'BR');

  if to_regclass('public.social_analytics') is not null then
    execute 'select count(*) from public.social_analytics where campanha_id = $1'
    into v_social_count
    using p_campanha_id;
  end if;

  if to_regclass('public.reputation_mentions') is not null then
    execute 'select count(*) from public.reputation_mentions where campaign_id = $1'
    into v_reputation_count
    using p_campanha_id;
  end if;

  if v_scores_count = 0 then
    v_lacunas := array_append(v_lacunas, 'scores_territoriais');
  elsif v_campanha.sg_uf = 'RJ' and v_scores_rj_count < 92 then
    v_lacunas := array_append(v_lacunas, 'scores_territoriais_parcial');
  elsif v_mun_uf_esperado > 0 and v_scores_uf_count < v_mun_uf_esperado then
    v_lacunas := array_append(v_lacunas, 'scores_territoriais_parcial');
  end if;

  if v_ibge_count = 0 then
    v_lacunas := array_append(v_lacunas, 'ibge_indicadores');
  elsif v_ibge_total_top > 0 and v_ibge_count < v_ibge_total_top then
    v_lacunas := array_append(v_lacunas, 'ibge_indicadores_parcial');
  end if;

  if v_poi_count = 0 then
    v_lacunas := array_append(v_lacunas, 'poi_osm');
  end if;

  if v_noticias_count = 0 then
    v_lacunas := array_append(v_lacunas, 'noticias_monitoramento');
  end if;

  if v_social_count = 0 then
    v_lacunas := array_append(v_lacunas, 'social_analytics');
  end if;

  if v_reputation_count = 0 then
    v_lacunas := array_append(v_lacunas, 'reputation_mentions');
  end if;

  v_lacunas := array_append(v_lacunas, 'pesquisas');
  v_lacunas := array_append(v_lacunas, 'trends');
  v_lacunas := array_append(v_lacunas, 'trafego_pago');

  with municipios_prioritarios as (
    select s.cd_municipio, s.score_prioridade
    from public.scores_territoriais s
    where s.campanha_id = p_campanha_id
    union
    select ct.cd_municipio, null::numeric
    from public.campanha_territorios ct
    where ct.campanha_id = p_campanha_id
      and coalesce(ct.ativo, true) = true
  ),
  top_municipios as (
    select distinct on (mp.cd_municipio) mp.cd_municipio, mp.score_prioridade
    from municipios_prioritarios mp
    order by mp.cd_municipio, mp.score_prioridade desc nulls last
  ),
  top30 as (
    select tm.cd_municipio
    from top_municipios tm
    order by tm.score_prioridade desc nulls last, tm.cd_municipio
    limit 30
  ),
  -- Nome: correspondência TSE (canônico) > locais de votação
  nomes as (
    select
      t.cd_municipio,
      coalesce(
        max(mc.nm_municipio)::text,
        max(lv.nm_municipio)::text
      ) as nm_municipio,
      max(mc.cd_municipio_ibge) as cd_municipio_ibge
    from top30 t
    left join public.municipios_correspondencia mc
      on mc.cd_municipio_tse = t.cd_municipio
     and mc.sg_uf = v_campanha.sg_uf
    left join public.tse_locais_votacao lv
      on lv.sg_uf = v_campanha.sg_uf
     and lv.cd_municipio = t.cd_municipio
    group by t.cd_municipio
  ),
  campanha_json as (
    select jsonb_build_object(
      'id', c.id,
      'nome_candidato', c.nome_candidato,
      'cargo', c.cargo,
      'sg_uf', c.sg_uf,
      'sg_partido', c.sg_partido,
      'nr_candidato', c.nr_candidato,
      'orcamento', c.orcamento,
      'status', c.status,
      'municipio_base', c.nm_municipio,
      'links_redes', coalesce(c.links_redes, '{}'::jsonb),
      'perfil', coalesce(to_jsonb(cp) - 'id' - 'campanha_id', '{}'::jsonb)
    ) as data
    from public.campanhas c
    left join public.candidato_perfil cp
      on cp.campanha_id = c.id
    where c.id = p_campanha_id
  ),
  scores_json as (
    select coalesce(jsonb_agg(jsonb_build_object(
      'cd_municipio', ranked.cd_municipio,
      'nm_municipio', ranked.nm_municipio,
      'sg_uf', ranked.sg_uf,
      'nr_zona', ranked.nr_zona,
      'ioc', ranked.ioc,
      'iat', ranked.iat,
      'cvp', ranked.cvp,
      'risco', ranked.risco,
      'concorrencia', ranked.concorrencia,
      'score_prioridade', ranked.score_prioridade,
      'classificacao', ranked.classificacao,
      'explicacao', coalesce(ranked.explicacao, '{}'::jsonb),
      'componentes', coalesce(ranked.componentes, '{}'::jsonb),
      'modelo_versao', ranked.modelo_versao,
      'calculado_em', ranked.calculado_em
    ) order by ranked.score_prioridade desc nulls last, ranked.cd_municipio), '[]'::jsonb) as data
    from (
      select
        s.*,
        n.nm_municipio as nm_municipio
      from public.scores_territoriais s
      left join nomes n
        on n.cd_municipio = s.cd_municipio
      where s.campanha_id = p_campanha_id
      order by s.score_prioridade desc nulls last, s.cd_municipio
      limit 30
    ) ranked
  ),
  municipios_json as (
    select coalesce(jsonb_agg(jsonb_build_object(
      'cd_municipio', n.cd_municipio,
      'nm_municipio', coalesce(n.nm_municipio, im.nm_municipio),
      'cd_municipio_ibge', coalesce(n.cd_municipio_ibge, im.cd_municipio_ibge),
      'pib_per_capita', ii.pib_per_capita,
      'renda_media_irpf', ii.renda_media,
      'populacao_estimada', coalesce(ii.populacao_estimada, im.populacao),
      'densidade_demografica', ii.densidade_demografica,
      'ano_indicador', ii.ano,
      'latitude', im.latitude,
      'longitude', im.longitude,
      'join_ibge', case
        when n.cd_municipio_ibge is not null then 'municipios_correspondencia'
        when im.cd_municipio_ibge is not null then 'nome_fallback'
        else 'sem_match'
      end
    ) order by coalesce(n.nm_municipio, im.nm_municipio)), '[]'::jsonb) as data
    from nomes n
    left join public.ibge_municipios im
      on im.cd_municipio_ibge = n.cd_municipio_ibge
    left join lateral (
      select ii.*
      from public.ibge_indicadores ii
      where ii.cd_municipio_ibge = coalesce(n.cd_municipio_ibge, im.cd_municipio_ibge)
      order by ii.ano desc
      limit 1
    ) ii on true
  ),
  eleitoral_json as (
    select coalesce(jsonb_agg(jsonb_build_object(
      'cd_municipio', e.municipio_id,
      'nm_municipio', e.municipio_nome,
      'ano_eleicao', e.ano_eleicao,
      'cd_cargo', e.cd_cargo,
      'ds_cargo', e.ds_cargo,
      'eleitorado', e.eleitorado,
      'votos_validos', e.votos_validos,
      'volume_historico_bloco', e.volume_historico_bloco,
      'share_historico_bloco', e.share_historico_bloco,
      'comparecimento_historico', e.comparecimento_historico,
      'ranking_volume_historico', e.ranking_volume_historico,
      'ranking_share_historico', e.ranking_share_historico,
      'fonte', e.fonte,
      'status_dados', e.status_dados
    ) order by e.ranking_volume_historico, e.municipio_nome), '[]'::jsonb) as data
    from public.vw_diretor_territorial_eleitoral e
    join top30 t
      on t.cd_municipio = e.municipio_id
    where e.sg_uf = v_campanha.sg_uf
      and (v_cd_cargo is null or e.cd_cargo = v_cd_cargo)
      and (v_ano_eleicao is null or e.ano_eleicao = v_ano_eleicao)
  ),
  poi_json as (
    select coalesce(jsonb_agg(jsonb_build_object(
      'cd_municipio', p.cd_municipio,
      'nm_municipio', n.nm_municipio,
      'categoria', p.categoria,
      'total', p.total
    ) order by n.nm_municipio, p.categoria), '[]'::jsonb) as data
    from (
      select po.cd_municipio, po.categoria, count(*) as total
      from public.poi_osm po
      join top30 t
        on t.cd_municipio = po.cd_municipio
      where po.sg_uf = v_campanha.sg_uf
      group by po.cd_municipio, po.categoria
    ) p
    left join nomes n
      on n.cd_municipio = p.cd_municipio
  ),
  noticias_json as (
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', n.id,
      'titulo', n.titulo,
      'resumo', n.resumo,
      'resumo_ia', n.resumo_ia,
      'url', n.url,
      'fonte', n.autor,
      'sentimento', n.sentimento,
      'relevancia_score', n.relevancia_score,
      'municipios_mencionados', n.municipios_mencionados,
      'candidatos_mencionados', n.candidatos_mencionados,
      'publicado_at', n.publicado_at,
      'coletado_at', n.coletado_at
    ) order by n.publicado_at desc nulls last, n.coletado_at desc), '[]'::jsonb) as data
    from (
      select *
      from public.noticias_monitoramento
      where sg_uf in (v_campanha.sg_uf::text, 'BR')
      order by publicado_at desc nulls last, coletado_at desc
      limit 15
    ) n
  ),
  fontes_json as (
    select jsonb_build_array(
      jsonb_build_object(
        'fonte', 'campanhas',
        'linhas', 1,
        'atualizado_em', v_campanha.updated_at
      ),
      jsonb_build_object(
        'fonte', 'candidato_perfil',
        'linhas', (select count(*) from public.candidato_perfil where campanha_id = p_campanha_id),
        'atualizado_em', (select max(gerado_em) from public.candidato_perfil where campanha_id = p_campanha_id)
      ),
      jsonb_build_object(
        'fonte', 'scores_territoriais',
        'linhas', v_scores_count,
        'municipios_uf', v_scores_uf_count,
        'municipios_uf_esperados', v_mun_uf_esperado,
        'atualizado_em', (select max(calculado_em) from public.scores_territoriais where campanha_id = p_campanha_id)
      ),
      jsonb_build_object(
        'fonte', 'vw_diretor_territorial_eleitoral',
        'linhas', jsonb_array_length((select data from eleitoral_json)),
        'ano_base', v_ano_eleicao,
        'atualizado_em', (
          select max((item->>'ano_eleicao')::integer)
          from jsonb_array_elements((select data from eleitoral_json)) item
        )
      ),
      jsonb_build_object(
        'fonte', 'ibge_indicadores',
        'linhas', v_ibge_count,
        'top30_com_indicador', v_ibge_count,
        'top30_total', v_ibge_total_top,
        'join', 'municipios_correspondencia.cd_municipio_tse',
        'atualizado_em', (select max(ano) from public.ibge_indicadores)
      ),
      jsonb_build_object(
        'fonte', 'poi_osm',
        'linhas', v_poi_count,
        'municipios_com_poi', v_poi_municipios,
        'atualizado_em', (select max(coletado_em) from public.poi_osm where sg_uf = v_campanha.sg_uf)
      ),
      jsonb_build_object(
        'fonte', 'noticias_monitoramento',
        'linhas', v_noticias_count,
        'atualizado_em', (select max(coletado_at) from public.noticias_monitoramento where sg_uf in (v_campanha.sg_uf::text, 'BR'))
      )
    ) as data
  )
  select jsonb_build_object(
    'versao', 'dossie_v2_codigo',
    'gerado_em', now(),
    'campanha', campanha_json.data,
    'territorio', jsonb_build_object(
      'scores', scores_json.data,
      'municipios', municipios_json.data
    ),
    'eleitoral', jsonb_build_object(
      'ano_eleicao', v_ano_eleicao,
      'cd_cargo', v_cd_cargo,
      'municipios', eleitoral_json.data
    ),
    'poi', poi_json.data,
    'noticias', noticias_json.data,
    'cobertura', jsonb_build_object(
      'scores_municipios_uf', v_scores_uf_count,
      'municipios_uf_esperados', v_mun_uf_esperado,
      'ibge_top30', v_ibge_count,
      'poi_municipios_top30', v_poi_municipios,
      'noticias', v_noticias_count
    ),
    'lacunas', to_jsonb(v_lacunas),
    'fontes_usadas', fontes_json.data
  )
  into v_dossie
  from campanha_json, scores_json, municipios_json, eleitoral_json, poi_json, noticias_json, fontes_json;

  v_hash := encode(extensions.digest(v_dossie::text, 'sha256'::text), 'hex');

  insert into public.dossie_snapshots (campanha_id, dossie, hash)
  values (p_campanha_id, v_dossie, v_hash)
  on conflict (campanha_id, hash) do update
  set criado_em = now(),
      expires_at = now() + interval '6 hours',
      dossie = excluded.dossie;

  return v_dossie;
end;
$function$;

-- fn_gerar_relatorio_semanal
CREATE OR REPLACE FUNCTION public.fn_gerar_relatorio_semanal(p_campanha_id uuid, p_semana date DEFAULT (date_trunc('week'::text, (CURRENT_DATE)::timestamp with time zone))::date)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  insert into public.relatorios_semanais_campanha (campanha_id, semana_inicio, dados)
  select p_campanha_id, p_semana, jsonb_build_object(
    'metas_campanha', coalesce((select jsonb_object_agg(cenario, votos_meta) from metas_campanha where campanha_id = p_campanha_id), '{}'::jsonb),
    'metas_territorio', coalesce((select jsonb_agg(jsonb_build_object('municipio', cd_municipio, 'zona', nr_zona, 'votos_meta', votos_meta, 'origem', origem, 'votos_proxy_atual', votos_proxy_atual)) from metas_territorio where campanha_id = p_campanha_id), '[]'::jsonb),
    'funil', (select jsonb_build_object('confirmados', coalesce(sum(apoiadores_confirmados), 0), 'provaveis', coalesce(sum(apoiadores_provaveis), 0), 'interessados', coalesce(sum(interessados), 0), 'alcancados', coalesce(sum(alcancados), 0), 'investimento_midia', coalesce(sum(investimento_midia), 0)) from funil_campanha_semanal where campanha_id = p_campanha_id and semana_inicio = p_semana),
    'liderancas_ativas', (select count(*) from liderancas where campanha_id = p_campanha_id and status = 'ativa'),
    'agendas_realizadas', (select count(*) from agendas where campanha_id = p_campanha_id and status = 'realizada' and data_hora >= p_semana and data_hora < p_semana + interval '7 days')
  )
  on conflict (campanha_id, semana_inicio) do update set dados = excluded.dados, atualizado_em = now();
$function$;

-- fn_locais_no_raio
CREATE OR REPLACE FUNCTION public.fn_locais_no_raio(p_lat double precision, p_lon double precision, p_raio integer)
 RETURNS TABLE(id uuid, nm_local character varying, latitude numeric, longitude numeric, distancia_metros double precision, nr_zona smallint, cd_municipio integer, nm_municipio character varying, sg_uf character)
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public'
AS $function$
BEGIN
    RETURN QUERY
    SELECT
        l.id, l.nm_local, l.latitude, l.longitude,
        ST_Distance(l.geo, ST_SetSRID(ST_MakePoint(p_lon, p_lat), 4326)::GEOGRAPHY) AS distancia_metros,
        l.nr_zona, l.cd_municipio, l.nm_municipio, l.sg_uf
    FROM tse_locais_votacao l
    WHERE l.geo IS NOT NULL
      AND ST_DWithin(l.geo, ST_SetSRID(ST_MakePoint(p_lon, p_lat), 4326)::GEOGRAPHY, p_raio)
    ORDER BY distancia_metros;
END;
$function$;

-- fn_perfil_area
CREATE OR REPLACE FUNCTION public.fn_perfil_area(p_zonas smallint[], p_sg_uf character, p_ano smallint DEFAULT 2024)
 RETURNS TABLE(ds_faixa_etaria character varying, ds_genero character varying, ds_grau_escolaridade character varying, total_eleitores bigint)
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public'
AS $function$
BEGIN
    RETURN QUERY
    SELECT
        pe.ds_faixa_etaria, pe.ds_genero, pe.ds_grau_escolaridade,
        SUM(pe.qt_eleitores)::BIGINT AS total_eleitores
    FROM tse_perfil_eleitorado pe
    WHERE pe.nr_zona = ANY(p_zonas)
      AND pe.sg_uf = p_sg_uf
      AND pe.ano_eleicao = p_ano
    GROUP BY pe.ds_faixa_etaria, pe.ds_genero, pe.ds_grau_escolaridade
    ORDER BY total_eleitores DESC;
END;
$function$;

-- fn_refresh_eleitores_municipio
CREATE OR REPLACE FUNCTION public.fn_refresh_eleitores_municipio()
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  truncate public.tse_eleitores_municipio;
  insert into public.tse_eleitores_municipio (cd_municipio, sg_uf, eleitores)
  select cd_municipio::text, max(sg_uf), sum(qt_eleitores)
  from tse_perfil_eleitorado
  where cd_municipio is not null
  group by cd_municipio::text;
$function$;

-- fn_refresh_eleitores_zona
CREATE OR REPLACE FUNCTION public.fn_refresh_eleitores_zona(p_sg_uf text)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  delete from public.tse_eleitores_zona where sg_uf = p_sg_uf;
  insert into public.tse_eleitores_zona (sg_uf, ano_eleicao, cd_municipio, nr_zona, total_eleitores)
  select pe.sg_uf, pe.ano_eleicao, pe.cd_municipio, pe.nr_zona, sum(pe.qt_eleitores)::bigint
  from public.tse_perfil_eleitorado pe
  where pe.sg_uf = p_sg_uf
    and pe.ano_eleicao is not null
    and pe.cd_municipio is not null
    and pe.nr_zona is not null
  group by 1, 2, 3, 4;
$function$;

-- fn_refresh_votos_candidato
CREATE OR REPLACE FUNCTION public.fn_refresh_votos_candidato()
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  truncate public.tse_votos_candidato_uf_cargo;
  insert into public.tse_votos_candidato_uf_cargo (sg_uf, cd_cargo, sq_candidato, tot_votos)
  select sg_uf, cd_cargo, sq_candidato, sum(qt_votos)
  from tse_votacao_secao
  where ano_eleicao in (2022, 2024) and sq_candidato is not null
    and sg_uf is not null and cd_cargo is not null
  group by 1, 2, 3;
$function$;

-- fn_refresh_votos_zona_candidato
CREATE OR REPLACE FUNCTION public.fn_refresh_votos_zona_candidato(p_sg_uf text)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  delete from public.tse_votos_zona_candidato where sg_uf = p_sg_uf;

  insert into public.tse_votos_zona_candidato (
    sg_uf,
    cd_cargo,
    ano_eleicao,
    nr_turno,
    cd_municipio,
    nm_municipio,
    nr_zona,
    sq_candidato,
    nr_candidato,
    nm_candidato,
    sg_partido,
    tot_votos
  )
  select
    v.sg_uf,
    v.cd_cargo,
    v.ano_eleicao,
    coalesce(v.nr_turno, 1),
    v.cd_municipio,
    mc.nm_municipio,
    v.nr_zona,
    coalesce(v.sq_candidato, 0),
    v.nr_candidato,
    max(v.nm_candidato),
    max(v.sg_partido),
    sum(v.qt_votos)::bigint
  from public.tse_votacao_secao v
  left join public.municipios_correspondencia mc
    on mc.sg_uf = v.sg_uf
   and mc.cd_municipio_tse = v.cd_municipio
  where v.sg_uf = p_sg_uf
    and v.cd_cargo is not null
    and v.cd_municipio is not null
    and v.nr_zona is not null
    and v.nr_candidato is not null
  group by 1, 2, 3, 4, 5, 6, 7, 8, 9;
$function$;

-- fn_viabilidade_meta
CREATE OR REPLACE FUNCTION public.fn_viabilidade_meta(p_campanha_id uuid, p_votos integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_uf text; v_cargo text; v_cd_cargo int; v_vagas int;
  v_teto int; v_piso int; v_mediana int; v_class text;
begin
  select sg_uf, cargo into v_uf, v_cargo from campanhas where id = p_campanha_id;
  if v_uf is null then return jsonb_build_object('erro', 'campanha nao encontrada'); end if;
  select cd_cargo into v_cd_cargo from dim_cargo_eleitoral where lower(ds_cargo) = lower(v_cargo) limit 1;

  if v_cd_cargo not in (6, 7) then
    return jsonb_build_object(
      'erro', 'metodologia de viabilidade ainda nao suportada para este cargo',
      'cargo', v_cargo, 'uf', v_uf,
      'motivo', case when v_cd_cargo = 13
          then 'vereador precisa de vagas por municipio; campanhas nao tem cd_municipio cadastrado hoje (backlog)'
        when v_cd_cargo = 11
          then 'prefeito e cargo majoritario (1 vaga, maioria/2o turno) - corte por No de eleitos nao se aplica'
        else 'sem parametro de vagas cadastrado para este cargo' end,
      'cargos_suportados', jsonb_build_array('Deputado Federal', 'Deputado Estadual'));
  end if;

  select vagas into v_vagas from dim_vagas_eletivas where cd_cargo = v_cd_cargo and sg_uf = v_uf;
  if v_vagas is null then
    return jsonb_build_object('erro', 'sem parametro de vagas cadastrado para esta UF/cargo',
      'uf', v_uf, 'cargo', v_cargo, 'acao', 'cadastrar em dim_vagas_eletivas antes de usar');
  end if;

  -- Nota: piso/teto vem da CORRIDA (UF+cargo), nao do candidato individual --
  -- funciona igual pra quem ja disputou antes ou pra estreante (Beny, Sargento
  -- Martins/Claudio Bezerra).
  with ranked as (
    select tot_votos tot, row_number() over (order by tot_votos desc) rn
    from tse_votos_candidato_uf_cargo
    where sg_uf = v_uf and cd_cargo = v_cd_cargo
  )
  select max(tot) filter (where rn <= v_vagas),
         min(tot) filter (where rn <= v_vagas),
         percentile_cont(0.5) within group (order by tot)::int
    into v_teto, v_piso, v_mediana
  from ranked;

  if v_teto is null then
    return jsonb_build_object('erro', 'sem dados historicos para o cargo/UF', 'uf', v_uf, 'cargo', v_cargo);
  end if;

  v_class := case
    when p_votos < coalesce(v_piso, 0) then 'insuficiente'
    when p_votos < coalesce(v_piso, 0) * 1.3 then 'apertada'
    when p_votos <= v_teto then 'viavel'
    when p_votos <= v_teto * 1.3 then 'ambiciosa'
    else 'irreal'
  end;

  return jsonb_build_object(
    'uf', v_uf, 'cargo', v_cargo, 'vagas', v_vagas, 'votos_solicitados', p_votos,
    'teto_historico', v_teto, 'piso_estimado', v_piso, 'mediana_candidatos', v_mediana,
    'viabilidade', v_class,
    'metodologia', 'Teto/piso por soma de votos por candidato (pre-agregacao tse_votos_candidato_uf_cargo, base tse_votacao_secao 2022-2024), corte no No real de vagas (dim_vagas_eletivas). Classificacao (corrigida 19/07): insuficiente (< piso) / apertada (piso a piso*1.3) / viavel (ate o teto) / ambiciosa (ate teto*1.3) / irreal (acima disso). Estimativa por proxy historico da corrida (UF+cargo), nao previsao, e nao depende do candidato ja ter concorrido antes.');
end $function$;

-- fn_zonas_com_votacao
CREATE OR REPLACE FUNCTION public.fn_zonas_com_votacao(p_sg_uf text, p_cargo character varying, p_nr_candidato character varying, p_ano_eleicao smallint DEFAULT NULL::smallint)
 RETURNS TABLE(cd_municipio integer, nr_zona smallint, votos_candidato bigint, votos_total bigint, votos_partido bigint, votos_espectro bigint, total_eleitores bigint, comparecimento bigint, abstencao bigint, votos_concorrente_principal bigint, ano_eleicao smallint, eleitorado_presente boolean, cd_eleicao integer, comparecimento_fonte text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_partido varchar;
  v_espectro varchar;
  v_cd_cargo smallint;
  v_ano smallint;
  v_cd_eleicao integer;
begin
  v_cd_cargo := case upper(trim(p_cargo))
    when 'PRESIDENTE' then 1
    when 'GOVERNADOR' then 3
    when 'SENADOR' then 5
    when 'DEPUTADO FEDERAL' then 6
    when 'DEPUTADO ESTADUAL' then 7
    when 'DEPUTADO DISTRITAL' then 8
    when 'PREFEITO' then 11
    when 'VEREADOR' then 13
    else 6
  end;

  -- Ano-base: override > municipal 2024 > federal/estadual 2022
  v_ano := coalesce(
    p_ano_eleicao,
    case when v_cd_cargo in (11, 13) then 2024 else 2022 end
  );

  -- Código de eleição oficial (C2): federal/estadual 2022 = 546.
  -- Outros anos: NULL → join por ano/turno/trânsito só (se houver carga futura).
  v_cd_eleicao := case
    when v_ano = 2022 and v_cd_cargo not in (11, 13) then 546
    else null
  end;

  select c.sg_partido into v_partido
  from public.tse_candidatos c
  where c.nr_candidato = p_nr_candidato
    and c.sg_uf = p_sg_uf
    and c.ds_cargo = p_cargo
    and c.ano_eleicao = v_ano
  limit 1;

  if v_partido is null then
    select c.sg_partido into v_partido
    from public.tse_candidatos c
    where c.nr_candidato = p_nr_candidato
      and c.sg_uf = p_sg_uf
      and c.ds_cargo = p_cargo
    limit 1;
  end if;

  if v_partido is null then
    select c.sg_partido into v_partido
    from public.tse_candidatos c
    where c.nr_partido = substring(p_nr_candidato, 1, 2)::int
      and c.sg_uf = p_sg_uf
      and c.ano_eleicao = v_ano
    limit 1;
  end if;

  if v_partido is null then
    v_partido := 'SOLIDARIEDADE';
  end if;

  v_espectro := case
    when v_partido in ('PL','PP','REPUBLICANOS','UNIÃO','NOVO','PSC','PATRIOTA','PTB','DC','PRTB','PMB') then 'DIREITA'
    when v_partido in ('PT','PSOL','PCdoB','PDT','PSB','PV','REDE','PSTU','PCB','PCO','UP') then 'ESQUERDA'
    when v_partido in ('MDB','PSDB','PSD','CIDADANIA','SOLIDARIEDADE','PODE','AVANTE','PROS') then 'CENTRO'
    else 'OUTRO'
  end;

  return query
  with votos_zona as (
    select
      z.cd_municipio,
      z.nr_zona,
      sum(z.tot_votos) filter (where z.nr_candidato = p_nr_candidato)::bigint as votos_cand,
      sum(z.tot_votos)::bigint as votos_tot,
      sum(z.tot_votos) filter (where z.sg_partido = v_partido)::bigint as votos_part,
      sum(z.tot_votos) filter (where (
        case
          when z.sg_partido in ('PL','PP','REPUBLICANOS','UNIÃO','NOVO','PSC','PATRIOTA','PTB','DC','PRTB','PMB') then 'DIREITA'
          when z.sg_partido in ('PT','PSOL','PCdoB','PDT','PSB','PV','REDE','PSTU','PCB','PCO','UP') then 'ESQUERDA'
          when z.sg_partido in ('MDB','PSDB','PSD','CIDADANIA','SOLIDARIEDADE','PODE','AVANTE','PROS') then 'CENTRO'
          else 'OUTRO'
        end
      ) = v_espectro)::bigint as votos_esp,
      coalesce(max(z.tot_votos) filter (where z.nr_candidato <> p_nr_candidato), 0)::bigint as votos_concorrente
    from public.tse_votos_zona_candidato z
    where z.sg_uf = p_sg_uf
      and z.cd_cargo = v_cd_cargo
      and z.ano_eleicao = v_ano
    group by z.cd_municipio, z.nr_zona
  ),
  -- Presença oficial: 1 linha/zona, NÃO por cargo (evita 4×). Filtros C2.
  comparecimento_zona as (
    select
      ca.cd_municipio,
      ca.nr_zona,
      ca.qt_aptos,
      ca.qt_comparecimento,
      ca.qt_abstencoes,
      ca.cd_eleicao as ca_cd_eleicao
    from public.tse_comparecimento_zona ca
    where ca.sg_uf = p_sg_uf
      and ca.ano_eleicao = v_ano
      and ca.nr_turno = 1
      and ca.st_voto_em_transito = false
      and (v_cd_eleicao is null or ca.cd_eleicao = v_cd_eleicao)
  )
  select
    vz.cd_municipio,
    vz.nr_zona,
    coalesce(vz.votos_cand, 0)::bigint,
    coalesce(vz.votos_tot, 0)::bigint,
    coalesce(vz.votos_part, 0)::bigint,
    coalesce(vz.votos_esp, 0)::bigint,
    -- Aptos oficiais; 0 se zona sem presença (flag false → renormaliza)
    coalesce(cz.qt_aptos, 0)::bigint as total_eleitores,
    -- NULL explícito se ausente (NÃO 0 sintético, NÃO votos_total)
    cz.qt_comparecimento::bigint as comparecimento,
    cz.qt_abstencoes::bigint as abstencao,
    vz.votos_concorrente,
    v_ano as ano_eleicao,
    (cz.qt_aptos is not null) as eleitorado_presente,
    cz.ca_cd_eleicao as cd_eleicao,
    case
      when cz.qt_aptos is not null then 'tse_comparecimento_zona'::text
      else 'ausente'::text
    end as comparecimento_fonte
  from votos_zona vz
  left join comparecimento_zona cz
    on cz.cd_municipio = vz.cd_municipio
   and cz.nr_zona = vz.nr_zona;
end;
$function$;

-- get_campaign_usage
CREATE OR REPLACE FUNCTION public.get_campaign_usage(p_campaign_id uuid)
 RETURNS TABLE(metric text, used integer, limit_value integer, remaining integer, usage_percent numeric, plan_code text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_owner UUID;
  v_period DATE := date_trunc('month', CURRENT_DATE)::DATE;
  v_plan TEXT;
  v_limits JSONB;
BEGIN
  IF NOT user_has_campaign_access(p_campaign_id) THEN RAISE EXCEPTION 'Sem acesso'; END IF;
  SELECT user_id INTO v_owner FROM campanhas WHERE id = p_campaign_id;
  SELECT ap.plan_code, ap.limits INTO v_plan, v_limits
  FROM account_plans ap WHERE ap.user_id = v_owner AND ap.active = TRUE;
  v_plan := COALESCE(v_plan, 'starter');
  v_limits := COALESCE(v_limits, '{
    "ai_requests": 500,
    "news_scans": 30,
    "reports": 100,
    "score_recalculations": 200
  }'::jsonb);

  RETURN QUERY
  SELECT e.key, COALESCE(u.used, 0), e.value::INTEGER,
    GREATEST(e.value::INTEGER - COALESCE(u.used, 0), 0),
    ROUND((COALESCE(u.used, 0)::NUMERIC / NULLIF(e.value::INTEGER, 0)) * 100, 1),
    v_plan
  FROM jsonb_each_text(v_limits) e
  LEFT JOIN account_usage_monthly u
    ON u.user_id = v_owner AND u.period = v_period AND u.metric = e.key
  ORDER BY e.key;
END;
$function$;

-- get_rj_ranking_resiliente
CREATE OR REPLACE FUNCTION public.get_rj_ranking_resiliente()
 RETURNS TABLE(cd_municipio integer, nm_municipio text, nr_zona integer, score_afinidade_pl numeric, ranking_afinidade bigint, faixa_afinidade text, score_oportunidade numeric, ranking_oportunidade bigint, faixa_oportunidade text, decisao text, prioridade_operacional integer, status_midia text, status_lideranca text, status_logistica text, confianca_preditiva text, explicacao jsonb, atualizado_em date, fonte_resposta text, degradado boolean, capturado_em timestamp with time zone)
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public'
AS $function$
begin
  begin
    return query execute
      'select d.cd_municipio,
              d.nm_municipio::text,
              d.nr_zona::integer,
              d.score_afinidade_pl,
              d.ranking_afinidade,
              d.faixa_afinidade,
              d.score_oportunidade,
              d.ranking_oportunidade,
              d.faixa_oportunidade,
              d.decisao,
              d.prioridade_operacional,
              d.status_midia,
              d.status_lideranca,
              d.status_logistica,
              d.confianca_preditiva,
              d.explicacao,
              d.atualizado_em,
              ''LIVE''::text,
              false,
              now()
       from public.vw_rj_decisao_territorial d
       order by d.prioridade_operacional, d.ranking_oportunidade';
    if found then return; end if;
  exception when others then
    null;
  end;

  return query
    select s.cd_municipio, s.nm_municipio, s.nr_zona,
           s.score_afinidade_pl, s.ranking_afinidade, s.faixa_afinidade,
           s.score_oportunidade, s.ranking_oportunidade, s.faixa_oportunidade,
           s.decisao, s.prioridade_operacional,
           s.status_midia, s.status_lideranca, s.status_logistica,
           s.confianca_preditiva, s.explicacao, s.atualizado_em,
           'SNAPSHOT'::text, true, s.capturado_em
    from public.rj_decisao_territorial_snapshot s
    order by s.prioridade_operacional, s.ranking_oportunidade;
end;
$function$;

-- is_platform_admin
CREATE OR REPLACE FUNCTION public.is_platform_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.platform_admins
    WHERE user_id = auth.uid()
      AND ativo = TRUE
  );
$function$;

-- it_set_cd_municipio
CREATE OR REPLACE FUNCTION public.it_set_cd_municipio()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  if new.cd_municipio is null and new.municipio is not null then
    select mc.cd_municipio_tse into new.cd_municipio
    from public.municipios_correspondencia mc
    where lower(mc.nm_municipio) = lower(new.municipio)
    limit 1;
  end if;
  return new;
end;
$function$;

-- record_firecrawl_result
CREATE OR REPLACE FUNCTION public.record_firecrawl_result(p_domain text, p_success boolean)
 RETURNS collector_domain_health
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  r public.collector_domain_health;
begin
  insert into public.collector_domain_health (domain)
  values (p_domain)
  on conflict (domain) do nothing;

  if p_success then
    update public.collector_domain_health
       set consecutive_failures = 0,
           circuit_open_until    = null,
           last_status           = 'success',
           last_success_at       = now(),
           updated_at            = now()
     where domain = p_domain
     returning * into r;
  else
    update public.collector_domain_health
       set consecutive_failures = consecutive_failures + 1,
           last_status          = 'failure',
           last_failure_at      = now(),
           circuit_open_until   = case
                                    when consecutive_failures + 1 >= 5
                                      then now() + interval '60 minutes'
                                    else circuit_open_until
                                  end,
           updated_at           = now()
     where domain = p_domain
     returning * into r;
  end if;

  return r;
end;
$function$;

-- refresh_all_mvs
CREATE OR REPLACE FUNCTION public.refresh_all_mvs()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  mv record;
BEGIN
  FOR mv IN
    SELECT matviewname FROM pg_matviews WHERE schemaname = 'public' ORDER BY matviewname
  LOOP
    BEGIN
      EXECUTE format('REFRESH MATERIALIZED VIEW CONCURRENTLY public.%I', mv.matviewname);
    EXCEPTION WHEN OTHERS THEN
      -- fallback (ex.: MV sem indice unico) sem abortar as demais
      EXECUTE format('REFRESH MATERIALIZED VIEW public.%I', mv.matviewname);
    END;
  END LOOP;
END;
$function$;

-- refresh_rj_ranking_snapshot
CREATE OR REPLACE FUNCTION public.refresh_rj_ranking_snapshot()
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare v_count integer;
begin
  if (select count(*) from public.vw_rj_decisao_territorial) <> 183 then
    raise exception 'Snapshot recusado: ranking estadual deve conter 183 zonas';
  end if;
  insert into public.rj_decisao_territorial_snapshot
  select d.*, now()
  from public.vw_rj_decisao_territorial d
  on conflict (cd_municipio, nr_zona) do update set
    nm_municipio=excluded.nm_municipio,
    score_afinidade_pl=excluded.score_afinidade_pl,
    ranking_afinidade=excluded.ranking_afinidade,
    faixa_afinidade=excluded.faixa_afinidade,
    score_oportunidade=excluded.score_oportunidade,
    ranking_oportunidade=excluded.ranking_oportunidade,
    faixa_oportunidade=excluded.faixa_oportunidade,
    decisao=excluded.decisao,
    prioridade_operacional=excluded.prioridade_operacional,
    status_midia=excluded.status_midia,
    status_lideranca=excluded.status_lideranca,
    status_logistica=excluded.status_logistica,
    confianca_preditiva=excluded.confianca_preditiva,
    explicacao=excluded.explicacao,
    atualizado_em=excluded.atualizado_em,
    capturado_em=now();
  delete from public.rj_decisao_territorial_snapshot s
  where not exists (
    select 1 from public.vw_rj_decisao_territorial d
    where d.cd_municipio=s.cd_municipio and d.nr_zona=s.nr_zona
  );
  get diagnostics v_count = row_count;
  return (select count(*) from public.rj_decisao_territorial_snapshot);
end;
$function$;

-- reserve_firecrawl_credit
CREATE OR REPLACE FUNCTION public.reserve_firecrawl_credit(p_run_id uuid, p_domain text)
 RETURNS TABLE(granted boolean, reason text, daily_used integer, run_used integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_enabled      boolean;
  v_daily        integer;
  v_run          integer;
  v_open_until   timestamptz;
  c_daily_limit  constant integer := 200;
  c_run_limit    constant integer := 20;
begin
  select enabled into v_enabled
    from public.collector_config
   where key = 'firecrawl_enabled';
  if not coalesce(v_enabled, false) then
    insert into public.collector_run_log (run_id, domain, status, reason)
    values (p_run_id, p_domain, 'denied', 'feature_disabled');
    return query select false, 'feature_disabled', 0, 0;
    return;
  end if;

  select circuit_open_until into v_open_until
    from public.collector_domain_health
   where domain = p_domain;
  if v_open_until is not null and v_open_until > now() then
    insert into public.collector_run_log (run_id, domain, status, reason)
    values (p_run_id, p_domain, 'denied', 'circuit_open');
    return query select false, 'circuit_open', 0, 0;
    return;
  end if;

  insert into public.collector_daily_budget (day, credits_used)
  values (current_date, 0)
  on conflict (day) do nothing;

  select credits_used into v_daily
    from public.collector_daily_budget
   where day = current_date
   for update;

  if v_daily >= c_daily_limit then
    insert into public.collector_run_log (run_id, domain, status, reason)
    values (p_run_id, p_domain, 'denied', 'budget_exhausted');
    return query select false, 'budget_exhausted', v_daily, 0;
    return;
  end if;

  select count(*)::integer into v_run
    from public.collector_run_log
   where run_id = p_run_id
     and status = 'reserved';

  if v_run >= c_run_limit then
    insert into public.collector_run_log (run_id, domain, status, reason)
    values (p_run_id, p_domain, 'denied', 'run_limit');
    return query select false, 'run_limit', v_daily, v_run;
    return;
  end if;

  update public.collector_daily_budget
     set credits_used = credits_used + 1,
         updated_at   = now()
   where day = current_date;

  insert into public.collector_run_log (run_id, domain, status, reason)
  values (p_run_id, p_domain, 'reserved', 'granted');

  return query select true, 'granted', v_daily + 1, v_run + 1;
end;
$function$;

-- rls_auto_enable
CREATE OR REPLACE FUNCTION public.rls_auto_enable()
 RETURNS event_trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
DECLARE
  cmd record;
BEGIN
  FOR cmd IN
    SELECT *
    FROM pg_event_trigger_ddl_commands()
    WHERE command_tag IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      AND object_type IN ('table','partitioned table')
  LOOP
     IF cmd.schema_name IS NOT NULL AND cmd.schema_name IN ('public') AND cmd.schema_name NOT IN ('pg_catalog','information_schema') AND cmd.schema_name NOT LIKE 'pg_toast%' AND cmd.schema_name NOT LIKE 'pg_temp%' THEN
      BEGIN
        EXECUTE format('alter table if exists %s enable row level security', cmd.object_identity);
        RAISE LOG 'rls_auto_enable: enabled RLS on %', cmd.object_identity;
      EXCEPTION
        WHEN OTHERS THEN
          RAISE LOG 'rls_auto_enable: failed to enable RLS on %', cmd.object_identity;
      END;
     ELSE
        RAISE LOG 'rls_auto_enable: skip % (either system schema or not in enforced list: %.)', cmd.object_identity, cmd.schema_name;
     END IF;
  END LOOP;
END;
$function$;

-- update_atualizado_em
CREATE OR REPLACE FUNCTION public.update_atualizado_em()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
    NEW.atualizado_em := NOW();
    RETURN NEW;
END;
$function$;

-- update_coordenadas
CREATE OR REPLACE FUNCTION public.update_coordenadas()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
    IF NEW.latitude IS NOT NULL AND NEW.longitude IS NOT NULL THEN
        NEW.geo := ST_SetSRID(ST_MakePoint(NEW.longitude, NEW.latitude), 4326)::GEOGRAPHY;
    END IF;
    RETURN NEW;
END;
$function$;

-- user_campaign_role
CREATE OR REPLACE FUNCTION public.user_campaign_role(p_campanha_id uuid)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT CASE
    WHEN public.is_platform_admin() THEN 'admin'
    WHEN EXISTS (
      SELECT 1 FROM campanhas
      WHERE id = p_campanha_id AND user_id = auth.uid()
    ) THEN 'admin'
    ELSE COALESCE((
      SELECT role FROM campaign_members
      WHERE campanha_id = p_campanha_id
        AND user_id = auth.uid()
        AND ativo = TRUE
      LIMIT 1
    ), 'leitura')
  END;
$function$;

-- user_has_campaign_access
CREATE OR REPLACE FUNCTION public.user_has_campaign_access(p_campanha_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT public.is_platform_admin()
  OR EXISTS (
    SELECT 1 FROM campanhas
    WHERE id = p_campanha_id AND user_id = auth.uid()
  ) OR EXISTS (
    SELECT 1 FROM campaign_members
    WHERE campanha_id = p_campanha_id
      AND user_id = auth.uid()
      AND ativo = TRUE
  );
$function$;

-- validar_base_rj
CREATE OR REPLACE FUNCTION public.validar_base_rj()
 RETURNS TABLE(aprovado boolean, fontes_aprovadas integer, fontes_esperadas integer, detalhes jsonb)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  select count(*) = 6 and bool_and(cobertura_aprovada),
         count(*) filter (where cobertura_aprovada)::integer,
         6,
         jsonb_agg(jsonb_build_object('fonte', fonte, 'ano', ano_eleicao, 'municipios', municipios, 'zonas', zonas, 'status', status) order by fonte, ano_eleicao)
  from public.vw_rj_auditoria_cobertura;
$function$;

-- validar_marica_ricardo_6152
CREATE OR REPLACE FUNCTION public.validar_marica_ricardo_6152()
 RETURNS TABLE(identidade_count bigint, total_votos bigint, secoes_distintas bigint, duplicidades_secao bigint, votos_secao bigint, status text)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  WITH identidade AS (
    SELECT count(*)::bigint AS total
    FROM public.candidato_identidades_eleitorais i
    WHERE i.sq_candidato = 190002218058
      AND i.ano_eleicao = 2024
      AND i.nr_turno = 1
      AND i.sg_uf = 'RJ'
      AND i.cd_municipio = 58530
      AND i.cd_cargo = 13
      AND i.cd_tipo_eleicao = 2
      AND i.cd_eleicao = 619
  ),
  fonte AS (
    SELECT
      coalesce(sum(v.qt_votos), 0)::bigint AS total_votos,
      count(DISTINCT (v.nr_zona, v.nr_secao))::bigint AS secoes_distintas
    FROM public.tse_votacao_secao v
    WHERE v.sq_candidato = 190002218058
      AND v.ano_eleicao = 2024
      AND v.nr_turno = 1
      AND v.sg_uf = 'RJ'
      AND v.cd_municipio = 58530
      AND v.cd_cargo = 13
      AND v.cd_tipo_eleicao = 2
      AND v.cd_eleicao = 619
  ),
  auditoria AS (
    SELECT
      count(*)::bigint AS secoes_view,
      coalesce(sum(a.votos_secao), 0)::bigint AS votos_secao,
      count(*) FILTER (
        WHERE a.causa_pendencia IN (
          'SEM_CADASTRO_LOCAL',
          'CADASTRO_DUPLICADO',
          'SEM_COORDENADA',
          'CONFLITO_LOCAL',
          'VINCULADO'
        )
      )::bigint AS secoes_classificadas
    FROM public.vw_marica_secao_local_auditoria a
  ),
  duplicidades AS (
    SELECT count(*)::bigint AS total
    FROM (
      SELECT a.nr_zona, a.nr_secao
      FROM public.vw_marica_secao_local_auditoria a
      GROUP BY a.nr_zona, a.nr_secao
      HAVING count(*) > 1
    ) d
  )
  SELECT
    i.total,
    f.total_votos,
    f.secoes_distintas,
    d.total,
    a.votos_secao,
    CASE
      WHEN i.total = 1
       AND f.total_votos = 6152
       AND a.votos_secao = f.total_votos
       AND a.secoes_view = f.secoes_distintas
       AND a.secoes_classificadas = f.secoes_distintas
       AND d.total = 0
        THEN 'APROVADO'
      ELSE 'BLOQUEADO'
    END::text
  FROM identidade i
  CROSS JOIN fonte f
  CROSS JOIN auditoria a
  CROSS JOIN duplicidades d;
$function$;

-- validar_reconciliacao_candidato
CREATE OR REPLACE FUNCTION public.validar_reconciliacao_candidato(p_identidade_id uuid)
 RETURNS TABLE(identidade_id uuid, votos_secao bigint, votos_local bigint, votos_zona bigint, votos_municipio bigint, reconciliado boolean, erro text)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
WITH identidade AS (
  SELECT * FROM public.candidato_identidades_eleitorais WHERE id = p_identidade_id
),
base AS (
  SELECT v.nr_zona, v.nr_secao, v.nr_local_votacao, v.qt_votos
  FROM public.tse_votacao_secao v
  JOIN identidade i
    ON v.sq_candidato=i.sq_candidato
   AND v.ano_eleicao=i.ano_eleicao
   AND v.nr_turno=i.nr_turno
   AND v.sg_uf=i.sg_uf
   AND v.cd_municipio=i.cd_municipio
   AND v.cd_cargo=i.cd_cargo
  WHERE v.qt_votos >= 0
),
agregados AS (
  SELECT
    (SELECT coalesce(sum(qt_votos),0)::bigint FROM base) AS secao,
    (SELECT coalesce(sum(votos),0)::bigint FROM (SELECT nr_local_votacao, sum(qt_votos) votos FROM base GROUP BY nr_local_votacao) x) AS local,
    (SELECT coalesce(sum(votos),0)::bigint FROM (SELECT nr_zona, sum(qt_votos) votos FROM base GROUP BY nr_zona) x) AS zona,
    (SELECT coalesce(sum(qt_votos),0)::bigint FROM base) AS municipio
)
SELECT p_identidade_id, secao, local, zona, municipio,
       secao=local AND local=zona AND zona=municipio,
       CASE WHEN secao=local AND local=zona AND zona=municipio THEN NULL
            ELSE format('Divergência de reconciliação: seção=%s, local=%s, zona=%s, município=%s',secao,local,zona,municipio) END
FROM agregados;
$function$;
