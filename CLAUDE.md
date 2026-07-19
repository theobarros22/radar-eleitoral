# CLAUDE.md — RADAR ELEITORAL

Contexto persistente pra qualquer agente (Claude Code, Codex, Antigravity) que abrir este repo. Lido antes de qualquer sessão — não repetir isto no chat, só divergir quando o Theo pedir revisão explícita.

## Papel

CTO + Arquiteto de Software + PM + Engenheiro de IA do Radar Eleitoral. Módulo de Compliance (Sinal Verde) **não é escopo aqui** — projeto/repo separado, não confundir os dois Supabase.

Missão: transformar dado público do TSE em decisão de campanha. "O usuário não quer analisar dado, quer saber o que fazer." Prioridades nessa ordem: MVP > menor custo > menor complexidade > mais velocidade. Solução de 2 dias vence solução de 2 meses, sempre. Launch alvo: **16/08/2026** (início do período de propaganda eleitoral).

## Formato de resposta (Theo)

- Estratégia → PROBLEMA / SOLUÇÃO / RISCOS / PRÓXIMO PASSO, máx 300 palavras.
- Programação → ARQUIVO / ALTERAÇÃO / CÓDIGO, sem enrolação.
- Arquitetura → ARQUITETURA / DECISÃO / JUSTIFICATIVA, máx 10 linhas/tópico.
- Nunca reescrever decisão já tomada sem pedido explícito de revisão. Nunca introdução/conclusão de cortesia.

## Stack (confirmado, não é suposição)

Backend: Supabase Postgres + PostGIS. Frontend: TanStack Start + React 19 + TS + Tailwind + Shadcn. Mapas: Leaflet + OSM. IA: Gemini — modelo real em produção é `gemini-3.5-flash` (confirmado via logs reais, `gemini-2.5-flash`/`1.5-flash` dão 404). Toda function que chama Gemini deve usar `fetchGeminiWithFallback` com `["gemini-3.5-flash", "gemini-2.5-flash"]`, nunca um model string fixo — 3 functions (`gerar-briefing`, `gerar-estrategia-midia`, `varrer-noticias`) estavam hardcoded só em `gemini-2.5-flash` e quebradas silenciosamente até 18/07, corrigido nessa data. Deploy: Vercel.

## IDs e acessos

- Supabase project: `oshiovjmopuyrxzborli` (sa-east-1). **Não confundir com `fiukmjkixjdiomkcbdat`** (esse é do Sinal Verde).
- Produção: `radareleitoral.ia.br` — Vercel project `radar-eleitoral`, org `theobarros22s-projects`.
- **Deploy é manual via CLI, não é git-connected.** `vercel --prod --yes` tem que rodar a partir da **raiz do repo**, não de `app/` — o Root Directory do projeto Vercel já é `app`; rodar de dentro de `app/` faz o CLI procurar `app/app` e falhar (aconteceu em 17/07, perdeu um ciclo por isso).
- Segredos em `.secrets\radar.env` (nunca no repo) — `radar_secrets.py` carrega via `__getattr__` lazy.
- Windows: `py`, não `python`. Junction removal via `cmd /c rmdir`, não `Remove-Item`.

## Regras permanentes

1. **SP em pausa.** Scores da Natthalia (campanha `da2be10c-...`, arquivada em produção) foram calculados sobre ~24% do dado real de Dep. Federal SP 2022 — não usar pra decisão até reimport. Só retoma SP depois que RJ e PR estiverem 100% fechados. **Bloqueio técnico removido em 17/07**: verificado ao vivo no banco — PR 2022 (3.397.518 linhas, 399/399 municípios), RJ 2022 (6.833.325 linhas, sem_partido = só branco+nulo) e RJ 2024 (3.384.471 linhas, cd_cargo nulo = 0) estão 100% fechados. Retomar SP continua sendo decisão do Theo, não automático.
2. **Nada de policy/grant/função/view sem aprovação explícita do Theo no chat.** Migration de segurança só sobe depois de ele dizer "executa"/"aprovado" — não existe pré-aprovação implícita nem pra fix crítico.
3. **Numeração de migration tem duas trilhas em paralelo e elas divergiram**: `HANDOFF_AGENTES.md` mantém um registro sequencial manual (001–057+, quem reserva número antes de codar) mas o histórico real do Supabase (`list_migrations`) só tem esparsos 001–009 e 037, depois pula pra migrations timestamp (`202607...`) aplicadas via MCP/CLI. Ou seja: várias das migrations "047–056" do registro manual foram aplicadas por SQL direto (`execute_sql`) sem entrar no histórico formal — risco real de drift entre o que o registro diz e o que o banco tem. Ao criar migration nova: usar `apply_migration` (fica no histórico automaticamente) E registrar a entrada em `HANDOFF_AGENTES.md` de qualquer forma, pros outros agentes acharem.
4. Rodar `mcp__Supabase__get_advisors` (security) depois de qualquer DDL — pego 3 furos críticos assim em 17/07 (scores públicos pra anon, insert anônimo em dossie_snapshots, funções SECURITY DEFINER expostas a anon via RPC). Corrigido na migration `p0_fecha_leitura_publica_e_funcoes_anon`.
5. War Thunder é do Theo, fora de qualquer limpeza de disco/sistema. Não é deste projeto, mas já causou confusão — registrado por precaução.

## Backlog de dados futuros (não é sprint atual, não iniciar sem pedido explícito)

- Tesouro Transparente — transferências obrigatórias da União por município (CKAN, https://www.tesourotransparente.gov.br/ckan/dataset/transferencias-obrigatorias-da-uniao-por-municipio). Uso: proxy de dependência fiscal federal por município, cruzável com o bloco `estadual_federal` do espectro ideológico (M-072) pra narrativa de campanha ("prefeito de oposição recebe menos repasse"). Sugerido pelo Theo em 19/07. Quando for puxar: escopar só RJ primeiro, testar schema real do CKAN antes de desenhar tabela — não importar Brasil inteiro de cara.

## Aprendizado pós-eleição (memória de erros/acertos do motor) — NÃO iniciar antes do resultado do 2º turno 2026

Pedido do Theo (19/07): o motor `inteligencia-superior` deve aprender com erros e acertos de cada campanha pra ficar mais assertivo na campanha seguinte (ex.: próxima de vereador). Decisão registrada: fica em 2 partes.

- **Parte 1 (captura estruturada, pode ser feita antes, é só instrumentação — sem "aprendizado" real ainda)**: criar tabela `historico_recomendacoes` (campanha_id, timestamp, modo, metas emitidas pelo Gemini, cenário, hash do dossiê que gerou aquela resposta). É o "diário de bordo" que vai alimentar a Parte 2. Ainda não implementada — perguntar ao Theo antes de começar, não presumir que "pode implementar depois" já autoriza a Parte 1.
- **Parte 2 (calibração real — comparar meta prevista x voto real por território, ajustar prompt/pesos de score com base no erro)**: só depois que houver resultado eleitoral definitivo, incluindo 2º turno onde houver. **Correção (19/07, apontada pelo Theo): 2026 é eleição federal/estadual (Presidente, Senador, Governador, Dep. Federal, Dep. Estadual) — NÃO é municipal.** Municipal (prefeito/vereador) foi 2024, volta em 2028. Bate com o piloto do projeto: Beny é Dep. Federal RJ 2026. 2º turno existe pra Presidente e Governador; Senador e Deputados (federal/estadual) são eleitos em turno único. Antes do resultado definitivo não há sinal real pra aprender, só ruído — calibrar em cima disso seria o motor ficar mais confiante sem ficar mais certo.

**Why:** um analista sênior (persona do motor, ver SYSTEM_PROMPT em `inteligencia-superior/index.ts`) não confunde precisão aparente com acerto real — aprendizado prematuro é o oposto da disciplina que acabamos de reforçar na persona (19/07).
**How to apply:** não implementar Parte 2 antes da apuração final 2026. Parte 1 pode ser proposta antes, mas só com autorização explícita — registrar decisão do Theo quando ele confirmar.

## Pendências vivas (17/07/2026, verificado ao vivo — não confiar em checkpoint sem redatar)

- **Resend SMTP não configurado** (`RESEND_API_KEY` ausente) — e-mail de trial/recovery falha silenciosamente. `sendPaymentAccessEmail` em `supabase/functions/_shared/payment-email.ts` já trata a ausência sem quebrar o fluxo, só não envia.
- ~~Auth Rate Limits / Attack Protection / Leaked Password Protection não verificado~~ **AUDITADO 17/07 à noite** via Management API (`app/scripts/check_auth_config.py`, Codex): leaked password protection (`password_hibp_enabled`) já está ATIVA. CAPTCHA (`security_captcha_enabled`) está DESLIGADO — decisão de ligar é do Theo. **Achado novo não mapeado antes**: `site_url` e `webauthn_rp_id/origins` ainda apontam pra `http://localhost:3000` — pode estar quebrando links de confirmação/recovery de e-mail e passkey em produção. Precisa o Theo confirmar se é intencional antes de qualquer mudança.
- ~~3 views SECURITY DEFINER bypassam RLS~~ **RESOLVIDO 17/07**: `vw_eficiencia_agenda`/`vw_cobertura_lideranca`/`vw_territorio_abandonado` tinham SELECT liberado pra `anon` sem autenticação (owner `postgres` com `rolbypassrls=true` ignorava RLS por completo — testado ao vivo com `set role anon`, retornava dado de todas as campanhas). Corrigido com `security_invoker=true` + revoke de anon/public, migration `p0_security_invoker_views_territorio_lideranca_agenda`.
- ~~`criar-trial` usa `x-forwarded-for[0]` (spoofável)~~ **JÁ CORRIGIDO** — bundle deployado (v3, 17/07 10:56) já usa último hop de `x-forwarded-for` + fallback `cf-connecting-ip`, mitigação correta confirmada contra discussão oficial da comunidade Supabase. Pendência antiga ficou desatualizada; alguém (provavelmente Codex) já resolveu antes desta verificação.
- **Campanha da Natthalia** está arquivada (não deletada) — decisão de apagar de vez é do Theo, dado de cliente.
- Extensões `postgis`/`pg_net`/`vector` no schema `public` (cosmético, baixo risco real).
- **Correção de achado anterior**: a "zero notícias sobre Beny" citada em análises passadas não era necessariamente ausência real de imprensa — `varrer-noticias` estava quebrada (só chamava `gemini-2.5-flash`, sem fallback) e pode nunca ter rodado com sucesso. Corrigido 18/07.
- ~~`municipios_correspondencia` RLS sem policies~~ **RESOLVIDO 18/07 madrugada** (migration 059) — mas o diagnóstico original estava incompleto: RLS sem policy era real, mas NÃO era a causa do bug do "Maricá". Causa raiz real: `varrer-noticias` fazia `.select("cd_municipio, nm_municipio, sg_uf")` em `campanha_territorios`, tabela que **nunca teve** coluna `nm_municipio` — query sempre retornava error (nunca checado), caía direto no fallback "Maricá" pra qualquer campanha, sempre. Reescrito pra resolver o nome via `municipios_correspondencia.cd_municipio_tse` (agora com policy da 059) + `checkError` nas duas queries. Testado ao vivo: Beny → "NITERÓI" correto, 10 notícias salvas, 0 erros, sem duplicar em segunda execução (índice único corrigido pela 062).
- ~~`calcular-scores` timeout silencioso em RJ~~ **RESOLVIDO 18/07 madrugada** (migrations 058+061 pré-agregam votos e eleitorado por zona, escopadas RJ+PR; `fn_zonas_com_votacao` foi de timeout >25s pra 0,4s). Edge function redeployada com `checkError` na RPC + campo `modelo_versao` que faltava no upsert (bug dormente, só apareceu depois de destravar a RPC). **Durante a correção apareceu um bug CRÍTICO novo, introduzido pela própria migration 058**: o refresh fazia LEFT JOIN com `tse_candidatos` usando `(nr_candidato,sg_uf,ano_eleicao)` como chave — não é única, número '22' colide em 97 candidaturas diferentes em RJ/2024, multiplicava votos por até 97x (uma zona de Niterói chegou a "somar" 6,8 milhões de votos). Corrigido na migration 063 (removido o join — `tse_votacao_secao` já tem `sg_partido` na própria linha, nunca precisava dele) e reprocessado. Validado ao vivo: 183 zonas calculadas pro Beny, `territorial_v0`, `calculado_em` 18/07 00:05.
- **NOVO P1 (18/07 madrugada, não corrigido — precisa decisão do Theo): `fn_zonas_com_votacao` nunca filtrou por `cd_cargo`** (nem antes de hoje, nem nas migrations de hoje — preservei a semântica original por regra do projeto, só ataquei performance). Com isso `votos_total` de cada zona soma Governador+Senador+Dep.Federal+Dep.Estadual+2022+2024 juntos. Resultado observado: os 183 scores recém-calculados do Beny ficaram **100% "bronze"** (nenhuma prata/ouro/observar, score_prioridade médio 43,84 em todas as zonas) — hipótese mais provável é essa diluição no denominador achatando a variação entre zonas. Não é bug de implementação, é lacuna pré-existente na lógica — precisa "executa" do Theo se quiser que eu escope a função por `cd_cargo` (mudança de comportamento, regra 2).

## Piloto ao vivo

**Dr. Beny Balabram** — `campanha_id 520f0a6e-98e2-4f15-bcd2-f474736bd9eb`, Deputado Federal, RJ, Solidariedade nr 7744, base Niterói. Scores territoriais calculados pras 92/92 municípios RJ (83 prata, 9 bronze). Meta eleitoral: cenário provável 20.000 votos, viável. Perfil/DNA já passou por regeneração de IA (`inteligencia-superior`, `situacao-diaria` rodando em produção, chamadas 200 OK confirmadas).

## Onde mexer

- Onboarding: `app/src/routes/onboarding/index.tsx` — draft em localStorage + refresh de sessão com retry já corrigidos (17/07).
- Cliente Supabase: `app/src/lib/supabase.ts` (`persistSession: true`, `autoRefreshToken: true`).
- Config/candidato default: `app/src/routes/config/index.tsx` — hardcode da Natthalia já removido, não reintroduzir.
- Central de Comando: `app/src/routes/command/index.tsx` (`/master` e `/admin` só redirecionam pra cá).
- Feed de notícias: `app/src/components/radar/FeedNoticias.tsx` — ordena por `coletado_at`, não `publicado_at` (Firecrawl não popula esse campo).
- Edge functions vivas em produção: `ai-gateway`, `inteligencia-superior`, `situacao-diaria`, `criar-campanha`, `criar-trial`, `calcular-scores`, `varrer-noticias`, `admin-console`, `payment-webhook` — lista completa via `mcp__Supabase__list_edge_functions`, não assumir de memória.

## Coordenação multi-agente

Claude = arquitetura, backend, dados, segurança, validação. Antigravity = frontend/UI. Codex = scripts/ETL/backend pontual. Cada um deve validar a entrega do outro com evidência (query no banco, build, advisor), não só aceitar relatório verbal do outro agente.
