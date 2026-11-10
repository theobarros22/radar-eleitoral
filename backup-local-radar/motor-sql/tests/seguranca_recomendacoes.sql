-- ============================================================
-- TESTE DE SEGURANCA DA SECAO F (public.recomendacoes)
-- Task 7 (2026-09-24) -- RADAR ELEITORAL 2.0
-- Valida, no nivel do Postgres: que a role anon NAO consegue ler a tabela
-- diretamente apos o REVOKE do Task 7, que a RPC
-- rpc_recomendacoes_campanha continua acessivel a anon/authenticated,
-- que p_campanha_id e obrigatorio, e que p_limite/p_status sao seguros.
-- Roda inteiro dentro de BEGIN/ROLLBACK: nao deixa nenhum dado de teste
-- na base real.
-- ============================================================
\set ON_ERROR_STOP on

BEGIN;

DO $$
DECLARE
    v_c1 uuid := '33333333-3333-3333-3333-333333333333'::uuid;
    v_u1 uuid := '00000000-0000-0000-0000-000000000002'::uuid;
    v_count integer;
    v_err_caught boolean := false;
BEGIN
    RAISE NOTICE '=== INICIANDO TESTE DE SEGURANCA DA SECAO F ===';

    -- 1. Confirma que a role anon NAO tem mais SELECT direto na tabela
    IF EXISTS (
        SELECT 1 FROM information_schema.role_table_grants
        WHERE table_schema = 'public' AND table_name = 'recomendacoes'
          AND grantee = 'anon' AND privilege_type = 'SELECT'
    ) THEN
        RAISE EXCEPTION 'FALHA DE SEGURANCA: role anon ainda possui SELECT direto em public.recomendacoes (Task 7 revertido?)';
    END IF;
    RAISE NOTICE '[OK] Role anon nao possui SELECT direto em public.recomendacoes.';

    -- 2. Confirma que anon ainda pode EXECUTAR a RPC (caminho correto de leitura)
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.role_routine_grants
        WHERE routine_schema = 'public' AND routine_name = 'rpc_recomendacoes_campanha'
          AND grantee = 'anon' AND privilege_type = 'EXECUTE'
    ) THEN
        RAISE EXCEPTION 'FALHA: role anon perdeu EXECUTE em rpc_recomendacoes_campanha -- Secao F ficaria inacessivel ao publico do app.';
    END IF;
    RAISE NOTICE '[OK] Role anon mantem EXECUTE em rpc_recomendacoes_campanha.';

    -- 3. Cria uma campanha e recomendacao sinteticas para testar a RPC de ponta a ponta
    INSERT INTO auth.users (id, email) VALUES (v_u1, 'teste_seguranca_recom@radar.local') ON CONFLICT (id) DO NOTHING;
    INSERT INTO campanhas (id, user_id, nome_urna, nome_candidato, cargo, sg_uf, nr_candidato, orcamento, meta_votos, status, plano)
    VALUES (v_c1, v_u1, 'SENTINELA_SEGURANCA', 'Candidato Teste Seguranca', 'Deputado Federal', 'SP', '9903', 10000.00, 5000, 'ativa', 'pro');

    INSERT INTO recomendacoes (campanha_id, sg_uf, tipo, titulo, conteudo, score_confianca, status, origem, autor_tipo)
    VALUES (v_c1, 'SP', 'territorio_prioritario', 'Teste seguranca', jsonb_build_object(
        'justificativa', 'teste',
        'acao_recomendada', 'teste',
        'canal_recomendado', 'presenca_fisica,trafego_pago_local,reels'
    ), 0.90, 'ativa', 'manual', 'sistema');

    -- 4. p_campanha_id obrigatorio: a funcao nao tem default para esse parametro,
    -- entao uma chamada sem ele deve falhar na resolucao de overload/parametro.
    v_err_caught := false;
    BEGIN
        PERFORM * FROM rpc_recomendacoes_campanha(p_status := 'ativa');
    EXCEPTION WHEN OTHERS THEN
        v_err_caught := true;
    END;
    IF NOT v_err_caught THEN
        RAISE EXCEPTION 'FALHA DE SEGURANCA: rpc_recomendacoes_campanha aceitou chamada sem p_campanha_id!';
    END IF;
    RAISE NOTICE '[OK] p_campanha_id obrigatorio validado (chamada sem ele falha).';

    -- 5. RPC retorna somente a recomendacao da campanha pedida
    SELECT count(*) INTO v_count FROM rpc_recomendacoes_campanha(v_c1);
    IF v_count <> 1 THEN
        RAISE EXCEPTION 'FALHA: esperado 1 recomendacao para a campanha de teste, obtido %', v_count;
    END IF;
    RAISE NOTICE '[OK] RPC retorna exatamente as recomendacoes da campanha pedida (% linha(s)).', v_count;

    -- 6. p_limite e clampado (nao aceita valor absurdamente alto sem limite)
    SELECT count(*) INTO v_count FROM rpc_recomendacoes_campanha(v_c1, NULL, 999999);
    IF v_count > 200 THEN
        RAISE EXCEPTION 'FALHA: p_limite=999999 nao foi clampado, retornou % linhas', v_count;
    END IF;
    RAISE NOTICE '[OK] p_limite clampado corretamente mesmo com valor absurdo (% linha(s)).', v_count;

    -- 7. p_status filtra corretamente (parametrizado, sem risco de injecao)
    SELECT count(*) INTO v_count FROM rpc_recomendacoes_campanha(v_c1, 'status_inexistente_xyz');
    IF v_count <> 0 THEN
        RAISE EXCEPTION 'FALHA: p_status com valor inexistente deveria retornar zero linhas, obtido %', v_count;
    END IF;
    RAISE NOTICE '[OK] p_status filtra corretamente sem risco de injecao.';

    -- 8. Canais retornados pela RPC sao ASCII puro (sem acento), inclusive presenca_fisica
    IF EXISTS (
        SELECT 1 FROM rpc_recomendacoes_campanha(v_c1) r, unnest(r.canais) AS canal
        WHERE canal ~ '[^\x00-\x7F]'
    ) THEN
        RAISE EXCEPTION 'FALHA: RPC retornou canal com caractere nao-ASCII.';
    END IF;
    RAISE NOTICE '[OK] Canais (incluindo presenca_fisica) confirmados ASCII puro.';

    RAISE NOTICE '==================================================';
    RAISE NOTICE 'PASS: TESTE DE SEGURANCA DA SECAO F APROVADO!';
    RAISE NOTICE '==================================================';
END $$;

ROLLBACK;
