# RISK_REGISTER - Riscos consolidados e classificados

Data: 19/07/2026. Classificação P0-P4 pelo Analista Sênior (Fable) após cruzar CODEX_FINDINGS (Sol), SENIOR_FINDINGS (Fable) e reauditoria direcionada. Cada linha traz o status de cruzamento e a evidência-chave verificada por leitura direta.

Legenda de origem: **AMBOS** (Sol e Fable convergiram) | **SOL** (só Codex) | **FABLE** (só Analista Sênior) | **DIVERGENTE** (avaliações diferentes - resolução registrada).

Legenda de estado do banco: como não houve acesso a produção, achados de banco valem para o **código versionado**; onde produção pode divergir, está anotado.

---

## P0 - Crítico (risco imediato de vazamento/perda/fraude)

### R-P0-1 - RPCs `SECURITY DEFINER` leem dados de qualquer campanha (cross-tenant) [SEC-002 / AMBOS-parcial]
- **Origem**: SOL (SEC-002); Fable confirmou a lógica por leitura direta.
- **Evidência**: `046_fn_dossie_candidato_snapshots.sql:73-76` - guarda `if current_user not in ('postgres','service_role') and not user_has_campaign_access(...)`. Em função `security definer`, `current_user` é o DONO da função (postgres, que aplica as migrations no Supabase), não o chamador. Logo a primeira condição é falsa e o check de acesso é PULADO para todo `authenticated`. `grant execute ... to authenticated` na linha 440. `fn_decompor_meta` (`054:39-53`) é `security definer` concedida a `authenticated` SEM nenhum check de acesso.
- **Cenário**: usuário autenticado (inclusive trial) chama `supabase.rpc('fn_dossie_candidato', {p_campanha_id: <uuid de outra campanha>})` e recebe dossiê completo (perfil, orçamento, scores, notícias, socioeconômico) de terceiros; `fn_decompor_meta` devolve metas por município de qualquer campanha.
- **Impacto**: quebra de isolamento entre clientes - dado estratégico de campanha adversária. Com piloto ao vivo e ambição SaaS multi-campanha, é o risco mais grave do sistema.
- **Confiança**: ALTA na lógica versionada. Ressalva: depende do OWNER real da função em produção (se alguém tiver feito `alter function owner to` para um role sem privilégio, o bypass não dispara) - não verificável sem banco. Mesmo assim `fn_decompor_meta` não tem check nenhum, então é cross-tenant independentemente do owner.
- **Correção**: trocar `current_user` por checagem do chamador via `auth.uid()`/`user_has_campaign_access(p_campanha_id)` incondicional para authenticated; manter caminho service_role por rota separada (a edge function já chama via `adminClient`/service_role, então pode-se exigir acesso sempre e o service_role continua passando por ser service_role no JWT, não por `current_user`). DDL = nova migration; aplicação fica com o Theo (regra "executa").

### R-P0-2 - Views operacionais sem `security_invoker` expõem dados cross-tenant; correção existe só em produção [SEC-003 / AMBOS]
- **Origem**: SOL (SEC-003); Fable confirmou a ausência no repo E a contradição com o CLAUDE.md.
- **Evidência**: `051_...:130-182` cria `vw_territorio_abandonado`, `vw_eficiencia_agenda`, `vw_cobertura_lideranca` sem `security_invoker=true`, sobre `scores_territoriais`/`agendas`. Grep: `security_invoker` só aparece nas migrations 070/071/072 - NÃO nessas views. A migration `p0_security_invoker_views_territorio_lideranca_agenda` citada no CLAUDE.md (pendência 3, "RESOLVIDO 17/07") NÃO existe em `app/supabase/migrations/`.
- **Cenário**: view comum executa com privilégio do owner e ignora RLS das tabelas base; `authenticated` consulta a view sem filtro de campanha e vê prioridades territoriais, custo e cobertura de outras campanhas.
- **Impacto**: cross-tenant (mesma classe do R-P0-1).
- **Confiança**: ALTA de que o repo está vulnerável. Produção PODE estar corrigida (fix aplicado via `execute_sql` fora do histórico) - mas isso é, por si, o R-P1-4 (drift): se o banco for recriado do repo, a falha volta. Não confiar na correção invisível.
- **Correção**: versionar `alter view ... set (security_invoker=true)` (ou reccriar) para as 3 views numa migration; reconciliar com o que está em produção.

## P1 - Alto (compromete segurança/funcionalidade central/crescimento próximo)

### R-P1-1 - `ai-gateway`: proxy Gemini para qualquer autenticado, sem campanha nem quota [SEC-005 / SOL]
- **Evidência**: `ai-gateway/index.ts:12-51` aceita `prompt`/`systemInstruction` arbitrários, NÃO chama `auth.getUser`, não exige campanha, não consome `ai_requests`; consumidores em `lib/aiConfig.ts`. `verify_jwt=true` só valida o token, não autoriza uso.
- **Impacto**: qualquer conta autenticada usa o Gemini do projeto fora de qualquer plano - abuso de custo e risco de esgotar quota (indisponibilidade do produto).
- **Confiança**: ALTA (ausência de controle é certa).
- **Correção**: `auth.getUser` + vínculo a campanha + `consumeUsage` atômico + limite de tamanho de prompt.

### R-P1-2 - `payment-webhook`: idempotência com corrida e erros críticos ignorados [INT-002 / AMBOS]
- **Evidência**: `payment-webhook/index.ts:66-90` (replay = check-then-insert), `104-161` (entitlement = check-then-insert), sem UNIQUE por `provider_event_id` nem por `order_id` (`016:20-21,45` só têm UNIQUE em `provider_payment_id`/`provider_customer_id`/`email`). Update do pedido e insert do entitlement não checam `.error`.
- **Cenário**: Asaas reentrega o mesmo evento em paralelo → duas chaves/entitlements; ou falha entre passos marca evento processado em estado parcial.
- **Impacto**: acesso duplicado ou pedido pago sem acesso; dinheiro real envolvido.
- **Confiança**: ALTA.
- **Correção**: UNIQUE `(provider, provider_event_id)` e por `order_id`; processar em transação/RPC atômica; checar todo `.error`. DDL = migration.

### R-P1-3 - Pagamento confirma sem entregar chave recuperável [INT-001 / AMBOS]
- **Evidência**: `payment-webhook/index.ts:131-185` gera chave clara, persiste só o hash (`sha256`), e-mail via Resend pode retornar `skipped` quando `RESEND_API_KEY` falta (`_shared/payment-email.ts`); mesmo assim marca `processed=true`. Retry acha entitlement existente e sai sem reenviar. Chave original é irrecuperável (só hash no banco). CLAUDE.md confirma `RESEND_API_KEY` AUSENTE hoje (pendência 1).
- **Impacto**: cliente paga, entitlement é criado, mas nunca recebe a chave - e não há como reemitir a original. Falha ativa AGORA (sem Resend configurado).
- **Confiança**: ALTA.
- **Correção**: token/link de ativação regenerável (não depender da chave clara efêmera); não marcar evento concluído sem estado de entrega; outbox. Combina com configurar Resend.

### R-P1-4 - Drift de migrations: schema não reproduzível + correções fora do histórico [DB-001 + SR-009/010 / AMBOS]
- **Evidência**: duplicatas 004/007/008/009/031/037, gaps 050/064/065; `007_security_hardening.sql` altera tabelas não criadas por migrations anteriores; `018` referencia `campanhas.usuario_id`/`usuarios` enquanto o app usa `user_id`; trilha paralela `app/supabase/production/`; correção do R-P0-2 aplicada fora do Git. CLAUDE.md normaliza o drift.
- **Impacto**: impossível recriar o banco do zero com confiança (disaster recovery, staging, novo dev); o repo NÃO é fonte de verdade do schema. Amplifica todos os riscos de banco.
- **Confiança**: ALTA.
- **Correção**: baseline canônico via `supabase db dump` verificado como marco novo; incorporar objetos de `production/`; timestamp-prefix daqui pra frente.

### R-P1-5 - Motor de scores mistura anos e injeta comparecimento/abstenção sintéticos rotulados como TSE [DB-003 / SOL]
- **Evidência**: `067_fix_eleitores_zona_pre_agregada.sql:103-104` fabrica `comparecimento = total*0.80` e `abstencao = total*0.20`; esses valores alimentam IOC/IAT/risco em `calcular-scores/index.ts:171-206`, enquanto `explicacao.fonte` é gravado como `"tse_votacao_secao"` (linha 240). A pré-agregação de eleitores não filtra `ano_eleicao` (soma todos os anos).
- **Impacto**: scores apresentados como "reais/TSE" contêm componente inventado (80/20 fixo) e denominadores inflados por soma de múltiplos anos. Decisão de alocação de recursos de campanha sobre número enviesado; risco de credibilidade com o cliente (Dep. Beny).
- **Confiança**: ALTA na lógica versionada.
- **Correção**: usar comparecimento/abstenção reais por eleição (ou remover o componente e recalibrar pesos) e filtrar/assinar por `ano_eleicao`; corrigir o rótulo de fonte para refletir dado sintético quando usado.

### R-P1-6 - 13 functions chamam Gemini sem fallback; helper correto existe e está morto [INT-003 + SR-002 / AMBOS]
- **Evidência**: `_shared/gemini.ts:13-76` (fallback `["gemini-3.5-flash","gemini-flash-latest","gemini-2.5-flash"]`) não é importado por ninguém. 13 functions com URL/modelo hardcoded; `gerar-narrativa`/`analisar-crise` têm cópia inline com UM modelo só. `inteligencia-superior`/`situacao-diaria` leem só `parts[0]`.
- **Impacto**: exatamente a falha que já derrubou `varrer-noticias` (pendência 7), latente em ~13 pontos. Depreciação/rename de `gemini-3.5-flash` derruba todo o produto de IA de uma vez.
- **Confiança**: ALTA.
- **Correção**: migrar todas para `_shared/gemini.ts`; deletar cópias inline; concatenar todos os `parts`. Baixo esforço, alto retorno.

### R-P1-7 - Acesso Starter manual quebra na ativação por `plan_code` inexistente no CHECK [COR-002 / SOL]
- **Evidência**: `emitir-acesso-starter.py:31` usa `PLAN_CODE="radar_starter_full"`; o CHECK de `account_plans.plan_code` (`017:129-137`) aceita `starter/pro/enterprise/diagnostico_express/radar_starter/radar_campanha/war_room` - NÃO `radar_starter_full`. `ativar-acesso/index.ts:113-124` copia o plan_code para `account_plans` no upsert → viola o CHECK → função deleta o usuário e libera a chave. O teste `test_emitir_acesso_starter.py` valida o valor incompatível.
- **Impacto**: cliente Starter emitido manualmente não consegue ativar - cria e apaga usuário, fica sem acesso. Falha silenciosa coberta por um teste que testa a coisa errada.
- **Confiança**: ALTA no schema versionado.
- **Correção**: usar `radar_starter` (ou versionar o novo plano no CHECK + limites); corrigir o teste para bater contra o CHECK real.

### R-P1-8 - Tabela `performance_redes_sociais` sem RLS versionado [DB-002 / SOL, refinado por Fable]
- **Evidência**: `010_campanha_redes_sociais.sql:5-18` cria a tabela (com `campanha_id`, alcance, engajamento, demografia) sem `enable row level security` nem policy; grep global não acha RLS pra ela; `useRedesSociais.ts` consulta direto.
- **CORREÇÃO DE CRUZAMENTO**: minha suspeita inicial de que `tarefas` também estava sem RLS foi REFUTADA pela reauditoria do Sol (V2) e reconfirmada por Fable: `051:90-105` cria `tarefas_member` (junto com `liderancas`/`agendas`) com `enable row level security` + policy `for all to authenticated` exigindo dono OU `campaign_members.ativo` OU `is_platform_admin()`, no `using` E no `with check`. `tarefas` está protegida. O achado restringe-se a `performance_redes_sociais` (e à necessidade de varrer TODAS as tabelas com `campanha_id` que não passaram por esse padrão).
- **Achado adicional do Sol (V2)**: `ia_cache` (`040:3-30`) tem RLS mas a insert policy só exige `auth.uid() = user_id`, NÃO valida vínculo com a campanha - um papel com INSERT direto poderia associar o próprio user a qualquer `campaign_id`. Mitigado por M-040 não conceder INSERT explícito e pelo fluxo real passar pela RLS de `campanhas`. Fica como sub-item de baixa severidade.
- **Impacto**: se os grants remotos permitirem, `authenticated` lê/escreve dados de marketing de outra campanha informando o `campanha_id`. Depende dos default privileges do banco (não verificável aqui).
- **Confiança**: MÉDIA-ALTA (ausência de RLS em `performance_redes_sociais` certa no código; acessibilidade depende de grant remoto).
- **Correção**: `enable row level security` + policy por membership em `performance_redes_sociais`; auditar toda tabela com `campanha_id` contra o padrão `*_member`; fechar a policy de `ia_cache` por campanha. Migration.

### R-P1-9 - `calcular-scores` confia em `sg_uf`/`cargo` do corpo do request [COR-001 / SOL]
- **Evidência**: `calcular-scores/index.ts:40` lê `sg_uf`/`cargo` do body e grava (`p_sg_uf: sg_uf`), sem derivar da campanha autorizada.
- **Impacto**: membro envia campanha RJ com `sg_uf=SP` → grava scores incoerentes na campanha, gasta quota. Integridade de dados dentro do próprio tenant.
- **Confiança**: ALTA.
- **Correção**: ignorar UF/cargo do corpo; usar exclusivamente `campanha.sg_uf`/`campanha.cargo`.

### R-P1-10 - Ausência total de CI e suíte de regressão desatualizada [SR-008 + TEST-001 + INFRA-001 / AMBOS]
- **Evidência**: sem `.github/workflows` (`git ls-files .github/**` vazio); `package.json` sem lint/typecheck/test; `verify-real-data-guards.mjs` falha por procurar tokens em `useCampanha.ts` após migração para `CampaignProvider.tsx`; `cvp.test.ts` falha por ESM; scripts de deploy listam 15/13 de 21 functions (omitem pagamentos). Dezenas de `tsc_*.txt` commitados = typecheck manual.
- **Impacto**: nenhuma rede contra regressões (R-P0/P1 passariam batido); deploy manual publica bundle inconsistente com falso-verde.
- **Confiança**: ALTA.
- **Correção**: 1 workflow com `tsc --noEmit` + testes de contrato (planos/webhook/RPC/contrato IS↔frontend); manifesto único de functions derivado de `functions/`.

## P2 - Médio

### R-P2-1 - Contrato `metas` array→objeto quebra silenciosamente a UI do motor IS [SR-001 + INT-004 / AMBOS]
- **Evidência**: `inteligencia-superior/index.ts:204-216` (working tree) - `metas` virou objeto e nasceu `cenarios`; `InteligenciaSuperior.tsx:36-41` (`normalizarBlocos`) só aceita valores array → `metas` some da tela; `cenarios` renderiza como JSON cru (`stringificarItem` não conhece as chaves).
- **Impacto**: no deploy do novo `index.ts`, a feature "META DE VOTOS" perde a faixa de metas na UI. Não quebra o app, mas oculta o entregável principal. É P2 porque depende de um deploy que ainda não ocorreu (mudança não commitada) - condiciona o REMEDIATION.
- **Confiança**: ALTA.
- **Correção**: atualizar `normalizarBlocos`/`stringificarItem` para o novo shape ANTES de deployar a function.

### R-P2-2 - `ia_cache` não é cache (não evita nenhuma chamada) [PERF-001 / SOL]
- **Evidência**: `inteligencia-superior/index.ts:97-175` só insere após o Gemini; chave inclui `crypto.randomUUID()` → nunca há hit. É log de auditoria, não cache.
- **Impacto**: custo/latência Gemini repetidos; nome engana o próximo dev.
- **Confiança**: ALTA.
- **Correção**: renomear para auditoria OU chave determinística (campanha+hash+modo+pergunta) com leitura antes da chamada.

### R-P2-3 - Views agregadoras pesadas expostas a `anon` [PERF-002 / SOL]
- **Evidência**: `026_views_cruzamento.sql:191-195` - `grant select ... to anon` em 5 views com GROUP BY/window sobre tabelas TSE.
- **Impacto**: chamadas anônimas repetidas custam CPU/IO no Postgres; dado é público (TSE), então não é cross-tenant - o risco é custo/DoS leve.
- **Confiança**: MÉDIA (sem benchmark).
- **Correção**: revogar `anon` onde não necessário; materializar; impor filtros.

### R-P2-4 - Rate limit de `ativar-acesso` spoofável e fail-open [SEC-004 + SR-004 / AMBOS-refinado]
- **Evidência**: `ativar-acesso/index.ts:21` usa `x-forwarded-for[0]` (spoofável); a query de contagem desestrutura só `{ count }`, ignorando `error` (fail-open). Fable confirmou que os INSERTs de tentativa EXISTEM (linhas 137 e 147, sucesso e falha) - então o limite REALMENTE conta (refuta a hipótese "conta zero"); o furo é só o IP forjável + erro engolido.
- **Impacto**: limite de 10/15min contornável trocando header. Mitigado por chave de 48 hex hasheada (brute force inviável) - risco real é abuso/ruído do endpoint público (verify_jwt=false).
- **Confiança**: ALTA.
- **Correção**: IP do último hop/`cf-connecting-ip`; fail-closed no erro; limite complementar por email/hash.

## P3 - Melhoria

### R-P3-1 - Arquivos de "segredo" rastreados no git - SEM segredo real dentro [SEC-001 / DIVERGENTE - resolvido por Fable]
- **DIVERGÊNCIA**: Sol classificou "crítica" mas NÃO pôde abrir os arquivos (regra da auditoria). Fable abriu e verificou o conteúdo real:
  - `app/env.production.radar` (5 linhas): só links públicos de checkout Asaas (`VITE_ASAAS_*_LINK`) e a URL pública do `ai-gateway`. Não há chave/senha/token.
  - `radar_secrets.py` e `app/scripts/radar_secrets.py`: são LOADERS (leem de `D:\PROJETO RADAR ELEITORAL\.secrets\radar.env`, fora do repo). Nenhum valor embutido.
  - Varredura do histórico dos 3 arquivos: 0 ocorrências de `sb_secret[_]`/`AIzaSy...`/JWT/URL postgres com senha embutida nas linhas adicionadas (88 linhas +, todas placeholders/loader).
- **Resolução**: NÃO é vazamento de segredo. É higiene: um `env.production.radar` versionado convida a colar segredo no futuro, e há 4 arquivos redundantes (`radar_secrets.py` na raiz, em `scripts/`, em `_to_delete/`).
- **Confiança**: ALTA (conteúdo lido diretamente).
- **Correção**: remover `env.production.radar` do índice (virar `.example` sem valores), consolidar o loader em 1 lugar, apagar `_to_delete/`. Baixa urgência. Observação: os links de checkout Asaas são semi-públicos (aparecem no frontend), mas convém tratá-los como config de deploy, não commitados.

### R-P3-2 - Duas narrativas divergentes deployadas (`generate-narrative` × `gerar-narrativa`) [CODE-001 / AMBOS]
- **Evidência**: diff 184+/192- entre as duas; frontend só usa `gerar-narrativa`; deploy publica ambas; a versão EN escreve em tabelas legadas.
- **Impacto**: manutenção duplicada, endpoint legado acessível, superfície extra.
- **Correção**: despublicar/remover a versão morta após confirmar zero consumidores externos.

### R-P3-3 - `.fuse_hidden` dentro de `app/src/routes/` + lixo de agente no repo [SR-013 / FABLE]
- **Evidência**: `app/src/routes/.fuse_hidden0000001000000001` (artefato Linux DENTRO da pasta de roteamento file-based do TanStack); raiz com `_cmd_tmp*.py`, `tmp/`, `_to_delete/`, `__pycache__/`, logs `codex_*.txt`/`tsc_*.txt` commitados.
- **Impacto**: risco de build não determinístico (o arquivo em routes/ merece verificação); clones poluídos; confusão do sucessor.
- **Correção**: remover artefatos; `.gitignore` para `.fuse_hidden*`; respeitar a regra do CLAUDE.md (não é limpeza geral de máquina).

### R-P3-4 - Superfícies admin redundantes (admin/adm/master/command) [SR-012 / FABLE]
- **Correção**: consolidar em `/command`, redirecionar com log, remover código morto.

### R-P3-5 - Gate de qualidade R5 (golden questions) do motor IS não implementado [SR-007 / FABLE]
- **Evidência**: `DIRECAO_2026-07-13` exige 10 perguntas douradas como gate; grep "golden" só em docs. R1-R4 implementados.
- **Correção**: implementar as 10 verificações pós-mudança de dossiê.

### R-P3-6 - Chave Gemini na query string [SR-006 / FABLE]
- **Correção**: usar header `x-goog-api-key` no `_shared/gemini.ts` (após R-P1-6).

## P4 - Evolução

### R-P4-1 - Custo de IA sem teto global nem observabilidade [SR-014 / FABLE]
- Teto por campanha existe (`consume_campaign_usage`); falta agregado/alerta global. Alta relevância ao escalar multi-campanha.

### R-P4-2 - Conhecimento pulverizado em ~145 docs sem índice de vigência [SR-011 / FABLE]
- Bus factor 1 (Theo); planos que se substituem sem marcar vigência. Mitigado parcialmente pelo HANDOVER_GUIDE desta auditoria.

### R-P4-3 - Janela regulatória 2026 como risco de prazo [SR-015 / FABLE]
- Fechar P0/P1 antes da fase quente da campanha (registro ago/2026); congelar features não essenciais depois.

### R-P4-4 - Sandbox do Codex CLI quebrado nesta máquina [INFRA / FABLE]
- `CreateProcessAsUserW` erro 5 com `WindowsApps\pwsh.exe`; `-s read-only/workspace-write` inutilizáveis. Operacional da máquina de dev, não do produto. Registrado no DECISION_LOG (D-004).

---

## Resumo quantitativo

- P0: 2 (ambos cross-tenant - RPCs SECURITY DEFINER e views sem security_invoker).
- P1: 10 (ai-gateway, webhook idempotência, webhook entrega de chave, drift migrations, scores sintéticos/mistura de anos, fallback Gemini, plan_code Starter, RLS ausente, UF do cliente, ausência de CI).
- P2: 4. P3: 6. P4: 4.
- Total: 26 riscos (20 do Codex + achados exclusivos de Fable + refinamentos).

## Divergências registradas

1. **SEC-001** (P3, não P0): Sol marcou crítico sem poder ler o conteúdo; Fable leu e confirmou que não há segredo real - só config pública e loaders. Resolução: rebaixado, mas mantida a ação de higiene.
2. **SEC-004 / rate limit** (refinado): a hipótese de Fable "attempts pode não inserir → conta zero" foi refutada pela própria verificação de Fable (inserts existem, 137/147). Fica só o vetor de XFF spoofável + fail-open, que ambos apontaram.

## Verificações que a auditoria NÃO pôde fechar (exigem banco/produção)

- Owner real de `fn_dossie_candidato`/`fn_decompor_meta` em produção (afeta a exploração do R-P0-1, mas `fn_decompor_meta` é cross-tenant independente disso).
- Se o hardening do R-P0-2 (views) e outras correções fora do Git estão de fato em produção.
- Grants/default privileges reais das tabelas sem RLS versionado (R-P1-8).
- Validade/existência de segredos ativos (não aplicável - conteúdo verificado é público).
- CVEs de dependências (offline).
