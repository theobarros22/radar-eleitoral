-- ============================================================
-- Isolamento da janela de planos (migracao 29, 24/09/2026).
-- Tudo dentro de transacao desfeita: nao deixa rastro.
--   1. plano gravado para a campanha A nunca aparece na campanha B
--   2. anon nao le a tabela campanha_planos direto (so pelas RPCs)
--   3. acompanhamento do plano de escalada e alertas nao vazam entre campanhas
-- ============================================================
\set ON_ERROR_STOP on
BEGIN;

DO $$
DECLARE
  v_a uuid := 'da2be10c-39b1-4f10-91cc-c6df67db32d3';  -- Natthalia (SP)
  v_b uuid;
  v_n integer;
  v_negado boolean := false;
BEGIN
  SELECT id INTO v_b FROM public.campanhas WHERE id <> v_a ORDER BY nome_candidato LIMIT 1;
  IF v_b IS NULL THEN RAISE EXCEPTION 'FALHA: precisa de uma segunda campanha para o teste'; END IF;

  INSERT INTO public.campanha_planos (campanha_id, slug, titulo, categoria, conteudo_md, autor)
  VALUES (v_a, 'sentinela-isolamento', 'SENTINELA A', 'plano', 'texto sentinela', 'teste');

  SELECT count(*) INTO v_n FROM public.fn_radar2_planos_campanha(v_b) WHERE slug = 'sentinela-isolamento';
  IF v_n <> 0 THEN RAISE EXCEPTION 'FALHA: plano da campanha A apareceu na campanha B'; END IF;

  SELECT count(*) INTO v_n FROM public.fn_radar2_planos_campanha(v_a) WHERE slug = 'sentinela-isolamento';
  IF v_n <> 1 THEN RAISE EXCEPTION 'FALHA: plano da campanha A nao voltou para a propria campanha'; END IF;

  SELECT count(*) INTO v_n FROM public.fn_radar2_plano_escalada_acompanhamento(v_b);
  IF v_n <> 0 THEN RAISE EXCEPTION 'FALHA: acompanhamento de escalada vazou para campanha sem plano (% linhas)', v_n; END IF;

  SELECT count(*) INTO v_n FROM public.fn_radar2_alertas_campanha(v_b) WHERE tipo IN ('plano_hoje','plano_fora','trava_escalada');
  IF v_n <> 0 THEN RAISE EXCEPTION 'FALHA: alerta de plano da campanha A apareceu na campanha B'; END IF;

  BEGIN
    SET LOCAL ROLE anon;
    PERFORM count(*) FROM public.campanha_planos;
  EXCEPTION WHEN insufficient_privilege THEN
    v_negado := true;
  END;
  RESET ROLE;
  IF NOT v_negado THEN RAISE EXCEPTION 'FALHA: anon consegue ler campanha_planos direto'; END IF;

  RAISE NOTICE 'PASS: planos isolados por campanha; anon sem acesso direto a tabela';
END $$;

ROLLBACK;
