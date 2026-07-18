-- 068: fecha grants apontados pelo Codex na validacao V-2 (RELATORIO_CODEX_VALIDACAO_066).
-- Causa: ALTER DEFAULT PRIVILEGES do Supabase concede EXECUTE explicito a
-- anon/authenticated/service_role em toda funcao criada/recriada em public.
-- "revoke from public" (M-066/067) NAO remove grants explicitos — mesma
-- licao do episodio fn_dossie (17/07), agora com default privileges.
-- Autorizacao: frente "custe o que custar" do Theo 18/07.

-- refresh e escrita: SO service_role
revoke execute on function public.fn_refresh_votos_zona_candidato(text) from anon, authenticated;

-- leitura agregada: authenticated + service_role (semantica original M-058), nunca anon
revoke execute on function public.fn_zonas_com_votacao(character, character varying, character varying) from anon;
