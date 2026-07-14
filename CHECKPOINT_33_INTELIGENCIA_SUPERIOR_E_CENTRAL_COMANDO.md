# CHECKPOINT 33 — INTELIGÊNCIA SUPERIOR OPERACIONAL + PLANO CENTRAL DE COMANDO
**Data:** 13/07/2026 · **Sessão:** Claude (Cowork) · **Supabase:** oshiovjmopuyrxzborli
**Segue de:** CHECKPOINT_32. Este doc é o handoff completo para a próxima sessão.

---

## 1. DECISÕES ESTRATÉGICAS DO THEO (13/07) — DEFINITIVAS

1. **Inteligência Superior é o MOTOR PRINCIPAL do projeto** (motor de transferência de conhecimento = dossiê).
2. **O produto NÃO será comercial em 2026.** Theo opera pessoalmente como ano-teste em campanhas reais (Beny, Natthalia, Ricardinho) para gerar casos de uso documentados. Venda no ápice: eleições 2028.
3. **Auditabilidade total por campanha é requisito de arquitetura:** toda decisão registrada, rastreável, imune a auditoria. Snapshot pré-urna congelado + backtest pós-urna = material de venda 2028.
4. **Codex e Antigravity estão disponíveis** para execução paralela (Codex esteve fora durante parte de 13/07; Claude assumiu e entregou o motor).
5. Prazo comprimido: Central de Comando em **6 dias (14→19/07)**, demo 20/07. SP segue EM PAUSA.

## 2. O QUE FOI ENTREGUE E VALIDADO EM 13/07 (não refazer)

### Motor Inteligência Superior — OPERACIONAL EM PRODUÇÃO (backend)
- `fn_dossie_candidato` (RPC, contrato dossie_v1: caps top-30 municípios/15 notícias, lacunas determinísticas) + `dossie_snapshots` (hash, TTL 6h) — migrations **045/046 APLICADAS**.
- Edge function `inteligencia-superior` DEPLOYADA: snapshot-first + adminClient p/ RPC (fix: fn leva ~19s em UF grande e authenticated tem statement_timeout=8s). Modelo **gemini-3.5-flash** (2.5 morreu p/ chaves novas). Modos: diagnostico, mapa_oportunidades, classificacao_territorios, meta_votos, plano, pergunta_livre. Prompt instrui usar fontes_usadas.linhas p/ totais.
- **GEMINI_API_KEY com billing ATIVO** (secret configurado na função). `SUPABASE_ACCESS_TOKEN` (sbp_) no radar.env → deploy CLI funciona (403 anterior = CLI logado em conta errada "vollareintelligence").
- **Golden questions 7/7 APROVADAS** contra gabarito SQL (campanha Beny, RJ), incluindo 2 armadilhas de honestidade (recusou inventar pesquisa e Instagram). Registro: tmp/gq_final.txt.
- Scores: **92/92 municípios RJ** calculados p/ Beny (id 520f0a6e-98e2-4f15-bcd2-f474736bd9eb).
- UI: aba "Inteligência Superior" em /analise/candidato (componente `InteligenciaSuperior.tsx`) — corrigidos: blocos_estruturados objeto→array, modo plano faltante na edge, lacunas 1:1 da API.
- `usePois.ts` no contrato canônico (cd_municipio IBGE via municipios_correspondencia, sem fallback de colunas).
- **Git: branch `claude/inteligencia-superior` MESCLADA na main** (merge feito 13/07 à noite). Working tree ainda tem WIP do Antigravity não commitado (stash pop aplicado).
- Vínculo temporário de teste (Beny ↔ conta natthaliapaccola2026) REMOVIDO após gabarito.

### Documentos emitidos (todos em docs/ + espelho em D:\PROJETO RADAR ELEITORAL\docs\)
- `DIRECAO_2026-07-13_MOTOR_CONHECIMENTO_IS.md` — revisão do PEDIDO 09 (R1-R5) + delegação.
- `PEDIDO_ANTIGRAVITY_05_INTELIGENCIA_SUPERIOR_UI.md` — handoff frontend (parcialmente executado pelo Claude).
- `AUDITORIA_ESTRATEGICA_RADAR_2026-07-13.md` — auditoria completa: 9 seções, matriz 25 itens, backlog T1-T8, promessas inviáveis.
- `PLANO_CENTRAL_DE_COMANDO_2026-07-13.md` — plano mestre 4 sprints (N1 Sala Situação, N2 Meta, N4 Operação + flags/badge), DDL completo.
- `EXECUCAO_COMPRIMIDA_CENTRAL_COMANDO.md` — compressão p/ 6 dias, 3 pistas, + AJUSTE ano-teste auditável.

## 3. ESTADO EXATO DA EXECUÇÃO (onde a próxima sessão continua)

### Dia 1 (em andamento quando este checkpoint foi gerado)
- [x] Merge `claude/inteligencia-superior` → main.
- [x] Migration **047** escrita (`047_feature_flags_cobertura.sql`): feature_flags (10 rotas-casca desativadas + /meta /operacao) + cobertura_uf + fn_atualizar_cobertura. **NÃO APLICADA no banco.**
- [x] Migration **048** escrita (`048_metas_campanha.sql`): metas_campanha, metas_territorio, fn_viabilidade_meta (teto/piso por SQL), fn_decompor_meta (IOC×eleitorado). **NÃO APLICADA. ATENÇÃO: fn_viabilidade usa rn<=46 (bancada federal RJ) — generalizar por cargo antes de aplicar** (vereador/estadual têm magnitudes diferentes; buscar qt de eleitos por cargo/UF ou parametrizar).
- [ ] Migration **049** (operacao: liderancas, agendas, tarefas, decisoes + vw_territorio_abandonado/eficiencia/cobertura_lideranca) — DDL especificado no plano mestre §S2.1 + requisito de auditoria (criado_por, imutabilidade).
- [ ] Migration **050** (situacao_diaria imutável + edge situacao-diaria + pg_cron) — spec §S3.1.
- [ ] Aplicar 047-050 no banco (via `tmp/db_run.py` + RADAR_DB_URL do radar.env, ou MCP).
- [ ] Deploy Vercel produção (main mesclada): `cd app; npx vercel --prod --force --yes`.

### Pistas delegadas (handoffs prontos nos docs)
- **CODEX:** RPCs/edges (fn_viabilidade generalizada, atualizar-cobertura+cron, situacao-diaria) — colar EXECUCAO_COMPRIMIDA + PLANO §S1.1/S2.1/S3.1.
- **ANTIGRAVITY:** flags na sidebar, badge cobertura, rótulo "proxy histórico" nos scores, wizard /meta, /operacao, warroom novo — colar EXECUCAO_COMPRIMIDA + PLANO §S0.2/S0.3/S1.2/S2.2/S3.2. Pendência antiga dele: fechar WIP (A-IS0) e sair da branch da raiz.
- **THEO:** token Meta Ad Library (iniciar já — dias de verificação), cadastro Ricardinho, disciplina de registrar decisões NO sistema.

## 4. RISCOS/PENDÊNCIAS ABERTOS
1. Colisão de numeração: 045/046 da branch `fase-3-map-clustering` (Motor Territorial v1, grão zona) ≠ 045/046 aplicadas (IS). Renumerar as da fase-3 no merge dela.
2. fn_dossie_candidato ~19s (RJ) — aceitável com snapshot-first; monitorar ao adicionar blocos meta/execucao/situacao (teto 25s).
3. Senha da conta de teste natthaliapaccola2026 passou por chat — trocar após o ciclo.
4. GQ3 (produto): município fora do top-30 é invisível ao dossiê — lookup on-demand é backlog T7.
5. MG 2022 na fato tem só 57k linhas (parcial) — verificar antes de usar MG em produção.
6. Working tree: WIP Antigravity não commitado convive com main — A-IS0 continua devido.

## 5. REFERÊNCIAS RÁPIDAS
| Item | Valor |
|---|---|
| Supabase | oshiovjmopuyrxzborli (sa-east-1) |
| Campanha Beny | 520f0a6e-98e2-4f15-bcd2-f474736bd9eb |
| Campanha Natthalia | da2be10c-39b1-4f10-91cc-c6df67db32d3 |
| Conta teste | natthaliapaccola2026@gmail.com (vê só Natthalia) |
| Segredos | D:\PROJETO RADAR ELEITORAL\.secrets\radar.env (GEMINI ok, sbp_ ok, RADAR_DB_URL ok) |
| Runner SQL local | tmp/db_run.py (psycopg2, autocommit, arquivos .sql com ';;') |
| Deploy edge | $env:SUPABASE_ACCESS_TOKEN + npx supabase functions deploy <fn> --project-ref oshiovjmopuyrxzborli |
| Deploy app | cd app; npx vercel --prod --force --yes |
| Volumetria | 29,6M votação (RJ/SP/PR/MG 22+24) · coords: RJ 100%, MG 63%, SP/PR 0% · POI 10,8k · IBGE só RJ |

**Instrução à próxima sessão:** continuar do §3 (Dia 1): generalizar fn_viabilidade por cargo → escrever 049/050 → aplicar 047-050 → deploy Vercel → delegar pistas. Decisões do §1 são definitivas; não rediscutir.
