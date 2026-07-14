# CHECKPOINT 35 — DEPLOY FRONTEND CENTRAL DE COMANDO CONCLUÍDO
**Data:** 14/07/2026 · **Sessão:** Claude (Cowork) · **Supabase:** oshiovjmopuyrxzborli
**Segue de:** CHECKPOINT_34. Fecha o ciclo de deploy do PEDIDO_ANTIGRAVITY_06.

---

## 1. RESULTADO
Produção no ar: `https://radareleitoral.ia.br` (confirmado por fetch externo, título correto,
sem erro). Commit final em produção: `daa05ee` (branch `main`).

## 2. INCIDENTES DESTE CICLO DE DEPLOY (não repetir os mesmos erros)
1. **`useSocioeconomico.ts` com bytes nulos** (`\0`) no final do arquivo — resíduo sujo de um
   merge entre worktrees. Sintoma: `tsc` falha com `TS1127: Invalid character` em toda coluna
   da última linha. Corrigido via reescrita limpa do arquivo + confirmado fisicamente (hexdump)
   por Theo na máquina real.
2. **`campanha.cd_municipio` não existe** — `campanhas` só tem `nm_municipio` (nome), nunca
   teve coluna de código. Corrigido em `analise/candidato/index.tsx:831` pra usar `nm_municipio`.
   **Pendente real:** `useSocioeconomico`/`municipios_correspondencia` esperam código, não nome —
   a resolução nome→código pode precisar de ajuste fino depois (ver se o `.eq("cd_municipio_tse",
   nm_municipio)` bate corretamente ou se precisa de um passo de lookup por nome antes).
3. **`~/lib/candidatoPerfilPayload` sumiu do repo** no processo de merge — import quebrado em
   `analise/candidato/index.tsx`, derrubava o build inteiro (`Rolldown failed to resolve import`).
   Recriado do zero (`app/src/lib/candidatoPerfilPayload.ts`), mapeando pro schema real de
   `candidato_perfil` (000_FULL_DEV_SETUP.sql) e pro formato de leitura já existente no mesmo
   arquivo (`temas_secundarios` como objeto `{list, dna_politico, dna_profissional, dna_eleitoral}`).
4. **Vercel: dois `vercel.json` conflitantes** (raiz com `cd app && npm run build` /
   `outputDirectory: app/dist`; `app/` com `npm run build` / `dist`) + Root Directory do projeto
   desalinhado. Fix: Root Directory = `app` no dashboard, Build Command = `npm run build`.
5. **Deployment bloqueado por permissão** (conta `vollareintelligence` não era membro do time) —
   resolvido rodando o deploy pela sessão local do Theo, já autenticada no time certo.
6. **Múltiplos agentes mexendo no mesmo projeto Vercel ao mesmo tempo** — um processo ficou
   clicando "Redeploy" numa entrada antiga quebrada enquanto pushes novos aconteciam, causando
   confusão sobre qual deployment realmente valia. Lição: só uma pessoa/processo mexe no
   dashboard de deploy por vez.
7. Lixo de depuração (`tsc_*.txt`) acabou commitado por um `git add -A` durante a investigação —
   inofensivo pro build, mas precisa de um commit de limpeza (`git rm app/tsc_*.txt app/src/tsc_*.txt
   app/src/routes/tsc_*.txt` — conferir exatamente quais entraram antes de rodar).

## 3. PRÓXIMO PASSO (autorizado pelo Theo)
Seguir pro backend do Central de Comando, conforme `docs/PEDIDO_CODEX_10_OPERACAO_CRON_SITUACAO_DIARIA.md`:
1. Codex aplica migrations 047→050 (comando exato já no documento).
2. Cron de `fn_atualizar_cobertura`.
3. Edge function `situacao-diaria` + cron 06h por campanha ativa.

**Atenção pro Codex:** antes de aplicar 048, revisar o seed de `dim_vagas_eletivas` (números de
Deputado Federal/Estadual por UF não foram verificados contra fonte oficial nesta sessão — limite
de busca). E lembrar da disciplina do item 6 acima: avisar antes de mexer em deploy/infra
compartilhado.
