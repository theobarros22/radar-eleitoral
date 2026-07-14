# DIREÇÃO 13/07/2026 — MOTOR DE TRANSFERÊNCIA DE CONHECIMENTO → INTELIGÊNCIA SUPERIOR

> Ordem do Theo (13/07): a Inteligência Superior é o MOTOR PRINCIPAL do projeto.
> Este doc REVISA o PEDIDO 09 e REORDENA o ciclo RJ (`DIRECAO_2026-07-12_CICLO_RJ.md` segue válida
> como referência; prioridades abaixo prevalecem). Validador de tudo: Claude. Meta: RJ operacional 25/07.

---

## 1. REVISÃO CRÍTICA DO PEDIDO 09 (o que muda e por quê)

O PEDIDO 09 está certo no princípio (IA nunca fabrica dado) mas fraco na engenharia do motor.
5 correções obrigatórias:

### R1 — Separar o MOTOR da edge function
O Passo 1 (agregação do dossiê) NÃO pode viver dentro de `inteligencia-superior/index.ts`.
Vira módulo próprio e reutilizável:
- **RPC SQL determinística:** `fn_dossie_candidato(campanha_id uuid) RETURNS jsonb` — uma função,
  todas as fontes, no banco (menos round-trips, testável por query direta).
- A edge function só: chama a RPC → monta prompt → chama Gemini → devolve.
- Benefício: o MESMO dossiê alimenta depois briefings, relatórios PDF e o Diretor IA territorial.
  1 motor, N consumidores. Sem isso, cada módulo reagrega e diverge (erro já vivido — CHECKPOINT_32).

### R2 — Contrato versionado `dossie_v1` (schema fixo)
```jsonc
{
  "versao": "dossie_v1",
  "gerado_em": "...",
  "campanha": { ... },                 // campanhas + candidato_perfil
  "territorio": {
    "scores": [ ... ],                 // scores_territoriais (top 30 por score_prioridade)
    "municipios": [ ... ]              // ibge_indicadores + ibge_municipios (só municípios com score ou da campanha)
  },
  "eleitoral": { ... },                // AGREGADOS via vw_diretor_territorial_eleitoral (039) — NUNCA reagregar tse_votacao_secao
  "poi": [ ... ],                      // contagem por categoria × município prioritário
  "noticias": [ ... ],                 // últimas 15 processadas (com sentimento/resumo_ia)
  "lacunas": [ "social_analytics", "pesquisas", ... ],   // COMPUTADAS POR CÓDIGO, não pelo LLM
  "fontes_usadas": [ {"fonte": "scores_territoriais", "linhas": 92, "atualizado_em": "..."} ]
}
```
Regras duras: grão município = view 039; grão zona = `fn_territorio_v1_zonas` (046) quando o Motor v1
estiver aplicado. `lacunas` e `fontes_usadas` são determinísticas (código verifica count>0 por fonte).
O LLM recebe lacunas prontas e só as NARRA. Isso torna o P2 (honestidade) verificável por SQL.

### R3 — Orçamento de tokens (hard caps por bloco)
Sem cap, o dossiê explode o contexto do Gemini e o custo. Limites v1:
top 30 municípios por score · 15 notícias · agregados eleitorais só do cargo/UF da campanha ·
POI só dos municípios prioritários · dossiê completo ≤ ~60k tokens. Corte SEMPRE por ranking
determinístico (score_prioridade / data), nunca aleatório.

### R4 — Snapshot auditável (cache + prova)
Tabela `dossie_snapshots` (campanha_id, dossie jsonb, hash, criado_em) com RLS.
- Cache: TTL 6h ou invalidação quando fonte atualiza — não recalcular a cada pergunta.
- Auditoria: toda resposta da IS grava `dossie_hash` usado → qualquer número citado é
  rastreável ao snapshot exato. Sem isso, P1 (determinismo) é inauditável.

### R5 — Gate de qualidade: golden questions
10 perguntas com resposta verificável no banco (ex.: "quantos votos o partido teve em Maricá em 2024?",
"quais 5 municípios de maior prioridade?", "o que falta de dado?"). Claude roda pós-deploy:
número citado ≠ banco → REPROVADO. Lacuna omitida ou dado inventado → REPROVADO.

---

## 2. DELEGAÇÃO — PISTA CODEX (backend/dados) — ordem de execução

### C-IS1 — Migration `fn_dossie_candidato` + `dossie_snapshots` ⚡ PRIORIDADE MÁXIMA
Contrato do §R2. Migration com próximo número livre, idempotente, RLS + grants no fim.
NÃO tocar views/funções existentes. **DoD:** `SELECT fn_dossie_candidato('<campanha_id do Beny>')`
retorna jsonb válido no schema dossie_v1, com `lacunas` corretas (conferíveis por count) e
blocos respeitando os caps do §R3. **Validador:** Claude via query direta.

### C-IS2 — Edge function `inteligencia-superior`
Conforme PEDIDO 09 §9.1, MAS: Passo 1 = chamada única à RPC (nada de query por fonte na função);
system prompt literal do PEDIDO 09; esqueleto de auth do padrão vigente (userClient RLS +
consumeUsage); verify_jwt=true; resposta grava `dossie_hash`. Modos da Fase 1: diagnostico,
mapa_oportunidades, classificacao_territorios, meta_votos, pergunta_livre.
**DoD:** POST real com campanha do Beny → `{resposta, blocos_estruturados, fontes_usadas, lacunas}`;
lacunas idênticas às da RPC. **Depende de:** C-IS1 + T1 (GEMINI_API_KEY).

### C-IS3 — Scores para os 92 municípios RJ
Hoje 4/92. Rodar o cálculo para todos (dossiê fraco = IS fraca; este é o combustível do motor).
**DoD:** `scores_territoriais` com ≥ 90 municípios RJ para a campanha ativa, valores não nulos.

### C-IS4 — Alimentadores do dossiê (rebaixados, mas mantidos): C1 coordenadas RJ → C2 POI OSM → C3 IRPF
Mesmos DoD da DIRECAO 12/07. Cada entrega dessas remove uma lacuna do dossiê — executar APÓS C-IS1/C-IS2/C-IS3.
Melhoria no C2: preferir extract Geofabrik RJ (.pbf) + osmium/pyrosm a 92 queries Overpass
(1 download, sem rate limit); Overpass só como fallback. Contrato `poi_osm` inalterado.
C4 (agendamento notícias) permanece por último.

---

## 3. DELEGAÇÃO — PISTA ANTIGRAVITY (frontend) — ordem de execução

### A-IS0 — Fechar WIP (A1+A2 da DIRECAO 12/07) — bloqueia tudo
Commit do WIP em branch própria + correção do contrato `poi_osm` no `usePois.ts` + testes da
Sala Master. Working tree limpo é pré-condição para o módulo novo. DoD inalterado.

### A-IS1 — Aba "INTELIGÊNCIA SUPERIOR" no perfil do candidato
Conforme PEDIDO 09 §9.2: 5 botões de modo + pergunta livre + render de blocos estruturados.
**Seção LACUNAS DE DADOS é obrigatória e vem do campo `lacunas` da API** (nunca inferida na UI),
com CTA por lacuna ("conectar redes", "cadastrar pesquisa"). Estado sem GEMINI_API_KEY =
aviso honesto "motor IA não configurado", nunca placeholder fake (P2).
**DoD:** os 5 modos respondendo com dados reais do Beny; lacunas visíveis; tsc + build limpos.

### A-IS2 — Card socioeconômico (A3 da DIRECAO 12/07)
Inalterado. Dados IBGE já no banco; campo IRPF honesto até C3 (dentro de C-IS4).

### A-IS3 — Validar camada POI com dados reais (A4) — após C2
Inalterado.

---

## 4. PISTA CLAUDE (validação + Motor v1)

1. **Golden questions (§R5):** escrever as 10 perguntas + gabarito SQL; rodar contra a IS após C-IS2. Gate de aprovação do módulo.
2. **Validação independente** de toda entrega Codex (C-IS1..C-IS4) por query direta (regra do CHECKPOINT_04).
3. **Motor v1 (CL1→CL4 da DIRECAO 12/07):** segue em paralelo; quando `fn_territorio_v1_zonas` estiver aplicada, entra como bloco `territorio.zonas` no dossie_v2 (grão zona). Não bloqueia a Fase 1 da IS.

## 5. PISTA THEO — bloqueadores humanos (inalterados + urgência revista)

| # | Item | O que bloqueia | Urgência |
|---|---|---|---|
| T1 | `GEMINI_API_KEY` em `D:\PROJETO RADAR ELEITORAL\.secrets\radar.env` | **C-IS2 inteiro — o motor não liga sem isso** | HOJE |
| T2 | Cadastro Ricardinho (checklist 18 itens) | Segunda campanha real p/ testar a IS | Esta semana |
| T3 | Token Meta Ad Library (verificação leva DIAS) | Fase 2 (sensores de tráfego) | Iniciar já |
| T4 | Confirmar rotação senha Postgres | Estado de segurança | Esta semana |

## 6. DEPENDÊNCIAS E CRITÉRIO DE ACEITE DO CICLO

```
T1 ─────────────┐
C-IS1 ► C-IS2 ──┴► A-IS1 ► golden questions (Claude) ► APROVAÇÃO DO MOTOR
C-IS3 ──────────► enriquece dossiê (não bloqueia C-IS2)
C-IS4 (C1►C2►C3)► remove lacunas ► A-IS3
A-IS0 ► A-IS1/A-IS2
```

**Aceite do ciclo (25/07):** candidato real cadastrado; aba Inteligência Superior respondendo os
5 modos com números que batem com o banco (golden questions 10/10); lacunas declaradas honestamente;
mapa com coordenadas RJ reais; card socioeconômico real. SP segue EM PAUSA.

## 7. REGRAS DE CONVIVÊNCIA
Inalteradas (DIRECAO 12/07 §regras): worktrees separadas, lotes via ctid, sem --no-verify,
PROIBIDO tocar views/funções/grants/policies sem PEDIDO, segredos só em radar.env, validação
independente do Claude fecha toda entrega.
