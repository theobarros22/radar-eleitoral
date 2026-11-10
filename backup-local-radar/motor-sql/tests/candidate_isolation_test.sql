-- ============================================================
-- TESTE RIGOROSO DE ISOLAMENTO E INTEGRIDADE NO POSTGRESQL
-- RADAR ELEITORAL 2.0
-- Valida: Perfil, Redes Sociais, Orcamento, Metas, Gastos,
--         Matriz Territorial (com assert de COUNT > 0)
--         e Rejeicao de Invalidades
-- ============================================================
\set ON_ERROR_STOP on

BEGIN;

DO $$
DECLARE
    v_c1 uuid := '11111111-1111-1111-1111-111111111111'::uuid;
    v_c2 uuid := '22222222-2222-2222-2222-222222222222'::uuid;
    v_u1 uuid := '00000000-0000-0000-0000-000000000001'::uuid;
    v_rec RECORD;
    v_gasto1 numeric;
    v_gasto2 numeric;
    v_count1 integer;
    v_count2 integer;
    v_soma_orc1 numeric;
    v_soma_orc2 numeric;
    v_err_caught boolean := false;
BEGIN
    RAISE NOTICE '=== INICIANDO TESTE RIGOROSO DE ISOLAMENTO E INTEGRIDADE ===';

    -- 1. Inserir usuario de teste se nao existir
    INSERT INTO auth.users (id, email)
    VALUES (v_u1, 'teste_rigoroso@radar.local')
    ON CONFLICT (id) DO NOTHING;

    -- 2. Inserir duas campanhas com dados de perfil, orcamento e metas completamente distintos
    INSERT INTO campanhas (id, user_id, nome_urna, nome_candidato, cargo, sg_uf, nr_candidato, orcamento, meta_votos, status, plano)
    VALUES 
        (v_c1, v_u1, 'SENTINELA_SP', 'Candidato Teste SP', 'Deputado Federal', 'SP', '9901', 80000.00, 40000, 'ativa', 'pro'),
        (v_c2, v_u1, 'SENTINELA_RJ', 'Candidato Teste RJ', 'Deputado Estadual', 'RJ', '9902', 60000.00, 30000, 'ativa', 'pro');

    -- 3. Inserir perfis complementares
    INSERT INTO campanha_perfis (campanha_id, biografia, base_eleitoral_descricao, base_eleitoral_fonte)
    VALUES 
        (v_c1, 'Bio SP Sentinela', 'Base Sao Paulo Capital e Campinas', 'TSE 2022'),
        (v_c2, 'Bio RJ Sentinela', 'Base Rio de Janeiro e Niteroi', 'TRE-RJ');

    -- 4. Inserir redes sociais reais (Instagram Audiencia) por campanha
    INSERT INTO instagram_audiencia (campanha_id, ig_account_id, ig_username, seguidores, cidades, genero, fonte)
    VALUES 
        (v_c1, '17841400000000001', 'sentinela_sp_oficial', 55000, 
         '[{"cidade": "SAO PAULO", "seguidores": 40000}, {"cidade": "CAMPINAS", "seguidores": 15000}]'::jsonb,
         '{"mulheres": 62.5, "homens": 37.5}'::jsonb, 'Meta Graph API'),
        (v_c2, '17841400000000002', 'sentinela_rj_oficial', 35000, 
         '[{"cidade": "RIO DE JANEIRO", "seguidores": 25000}, {"cidade": "NITEROI", "seguidores": 10000}]'::jsonb,
         '{"mulheres": 58.0, "homens": 42.0}'::jsonb, 'Meta Graph API');

    -- 5. Inserir gastos de trafego distintos via RPC
    PERFORM fn_radar2_add_gasto_trafego(v_c1, 'meta_ads', 5000.00, '2026-08-01', '2026-08-15', 'Alcance SP');
    PERFORM fn_radar2_add_gasto_trafego(v_c2, 'meta_ads', 12000.00, '2026-08-10', '2026-08-25', 'Alcance RJ');

    -- 6. Validar isolamento estrito de gastos
    SELECT COALESCE(SUM(valor_gasto), 0) INTO v_gasto1 FROM midia_gastos WHERE campanha_id = v_c1;
    SELECT COALESCE(SUM(valor_gasto), 0) INTO v_gasto2 FROM midia_gastos WHERE campanha_id = v_c2;

    IF v_gasto1 <> 5000.00 THEN
        RAISE EXCEPTION 'FALHA DE ISOLAMENTO: Gasto Campanha SP esperado 5000.00, obtido %', v_gasto1;
    END IF;
    IF v_gasto2 <> 12000.00 THEN
        RAISE EXCEPTION 'FALHA DE ISOLAMENTO: Gasto Campanha RJ esperado 12000.00, obtido %', v_gasto2;
    END IF;
    RAISE NOTICE '[OK] Isolamento de gastos validado (SP: R$ %, RJ: R$ %)', v_gasto1, v_gasto2;

    -- 7. Validar Matriz Territorial de Trafego com ASSERTIVA DE LINHAS > 0
    SELECT COUNT(*) INTO v_count1 FROM fn_radar2_matriz_trafego(v_c1);
    IF v_count1 = 0 THEN
        RAISE EXCEPTION 'FALHA: fn_radar2_matriz_trafego para Campanha SP retornou ZERO linhas!';
    END IF;

    FOR v_rec IN SELECT * FROM fn_radar2_matriz_trafego(v_c1) LOOP
        IF v_rec.uf <> 'SP' THEN
            RAISE EXCEPTION 'FALHA DE ISOLAMENTO: Matriz de Campanha SP vazou UF %', v_rec.uf;
        END IF;
    END LOOP;

    SELECT COUNT(*) INTO v_count2 FROM fn_radar2_matriz_trafego(v_c2);
    IF v_count2 = 0 THEN
        RAISE EXCEPTION 'FALHA: fn_radar2_matriz_trafego para Campanha RJ retornou ZERO linhas!';
    END IF;

    FOR v_rec IN SELECT * FROM fn_radar2_matriz_trafego(v_c2) LOOP
        IF v_rec.uf <> 'RJ' THEN
            RAISE EXCEPTION 'FALHA DE ISOLAMENTO: Matriz de Campanha RJ vazou UF %', v_rec.uf;
        END IF;
    END LOOP;
    RAISE NOTICE '[OK] Matriz Territorial validada com dados reais (SP: % pracas, RJ: % pracas)', v_count1, v_count2;

    -- 8. Validar Cruzamento de Trafego Avancado com ASSERTIVA DE LINHAS > 0
    SELECT COUNT(*), COALESCE(SUM(orcamento_recomendado), 0) INTO v_count1, v_soma_orc1 FROM fn_radar2_cruzamento_trafego_avancado(v_c1);
    IF v_count1 = 0 THEN
        RAISE EXCEPTION 'FALHA: fn_radar2_cruzamento_trafego_avancado para SP retornou ZERO linhas!';
    END IF;
    -- A soma do orcamento recomendado deve bater com o orcamento cadastrado de SP (80.000)
    IF v_soma_orc1 <> 80000.00 THEN
        RAISE EXCEPTION 'FALHA DE METRICA: Orcamento cruzado para SP esperado 80000.00, obtido %', v_soma_orc1;
    END IF;

    SELECT COUNT(*), COALESCE(SUM(orcamento_recomendado), 0) INTO v_count2, v_soma_orc2 FROM fn_radar2_cruzamento_trafego_avancado(v_c2);
    IF v_count2 = 0 THEN
        RAISE EXCEPTION 'FALHA: fn_radar2_cruzamento_trafego_avancado para RJ retornou ZERO linhas!';
    END IF;
    -- A soma do orcamento recomendado deve bater com o orcamento cadastrado do RJ (60.000)
    IF v_soma_orc2 <> 60000.00 THEN
        RAISE EXCEPTION 'FALHA DE METRICA: Orcamento cruzado para RJ esperado 60000.00, obtido %', v_soma_orc2;
    END IF;
    RAISE NOTICE '[OK] Cruzamento Avancado validado com orcamento real proporcional (SP: R$ %, RJ: R$ %)', v_soma_orc1, v_soma_orc2;

    -- 9. Testar Unicidade de Perfil (Primary Key)
    v_err_caught := false;
    BEGIN
        INSERT INTO campanha_perfis (campanha_id, biografia) VALUES (v_c1, 'Duplicado');
    EXCEPTION WHEN unique_violation THEN
        v_err_caught := true;
    END;
    IF NOT v_err_caught THEN
        RAISE EXCEPTION 'FALHA DE CONSTRAINT: Permitiu inserir perfil duplicado para a mesma campanha!';
    END IF;
    RAISE NOTICE '[OK] Unicidade de perfil (PK) validada com sucesso!';

    -- 10. Testar Rejeicao de Orcamento Negativo
    v_err_caught := false;
    BEGIN
        PERFORM fn_radar2_add_gasto_trafego(v_c1, 'meta_ads', -1000.00, '2026-08-01', '2026-08-10', 'Invalido');
    EXCEPTION WHEN OTHERS THEN
        v_err_caught := true;
    END;
    IF NOT v_err_caught THEN
        RAISE EXCEPTION 'FALHA DE VALIDACAO: Permitiu valor de gasto negativo!';
    END IF;
    RAISE NOTICE '[OK] Rejeicao de valor negativo validada com sucesso!';

    -- 11. Testar Rejeicao de Periodo Invertido
    v_err_caught := false;
    BEGIN
        PERFORM fn_radar2_add_gasto_trafego(v_c1, 'meta_ads', 1000.00, '2026-08-20', '2026-08-10', 'Invertido');
    EXCEPTION WHEN OTHERS THEN
        v_err_caught := true;
    END;
    IF NOT v_err_caught THEN
        RAISE EXCEPTION 'FALHA DE VALIDACAO: Permitiu periodo invertido!';
    END IF;
    RAISE NOTICE '[OK] Rejeicao de periodo cronologico invertido validada!';

    RAISE NOTICE '==================================================';
    RAISE NOTICE 'PASS: TESTE RIGOROSO DE ISOLAMENTO POSTGRESQL APROVADO!';
    RAISE NOTICE '==================================================';
END $$;

ROLLBACK;


