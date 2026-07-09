# CHECKPOINT 32 — Motor Territorial v1 (zona) + PEDIDO 02 (partido vazio PR) + reconciliacao de arquitetura
**Data:** 2026-07-08 · **Projeto:** Radar Eleitoral · Supabase oshiovjmopuyrxzborli
**Segue de:** CHECKPOINT_31_AUDITORIA_D0_D1_27_JUN.md / CHECKPOINT_31_AUDITORIA_D0_D1_RECONCILIACAO.md
**Sessao:** Claude Code (nao-sandboxed, MCP Supabase disponivel — track paralelo ao Claude sandboxed do CHECKPOINT_31)

## 1. DESCOBERTA — dois tracks paralelos convergindo no mesmo problema
Esta sessao (Claude Code, com MCP Supabase) construiu o Motor Territorial v1 **sem visibilidade**
do track documentado em CHECKPOINT_31 (Claude sandboxed + Antigravity), que ja tinha convergido
para uma arquitetura canonica: `tse_resultado_municipio_partido` (mig 038, grao **municipio x
cargo x partido**) + `vw_diretor_territorial_eleitoral` (mig 039), loader
`app/scripts/etl/import_tse_municipio_partido.py`.

**Nao ha redundancia total, mas ha sobreposicao real:**
- `tse_resultado_municipio_partido`/039 = grao **municipio**. Correto para Diretor Territorial
  (perguntas por municipio).
- `mv_base_zona_cargo`/`mv_votos_partido_zona_cargo`/`fn_territorio_v1_zonas` (minha mig 046) =
  grao **zona** (nr_zona). Necessario para o mapa tatico (camadas de calor por zona) e para a
  spec do IOC/IAT (`MODEL_V1_SPEC.md`), que e explicitamente sub-municipal. **Nao existe
  equivalente canonico em grao zona hoje** — isso e trabalho novo, nao duplicado.

**Onde HA duplicacao a evitar:** minhas MVs (046) leem direto de `tse_votacao_secao` (bruta),
igual ao que o loader canonico (`import_tse_municipio_partido.py`) ja faz com dedup/validacao
mais madura para o grao municipio. Qualquer consumo em grao MUNICIPIO (ex.: Diretor IA
respondendo "onde priorizar por municipio") deve ler de `vw_diretor_territorial_eleitoral`
(039), NUNCA reagregar por conta propria.

## 2. Sem colisao de numero de migration
045/046 (desta sessao) nao colidem com nenhum arquivo existente (035, 037-044 ja ocupados;
045/046 livres). A colisao ja documentada (031 model_versioning x tse_perfil_zona) e anterior
a esta sessao e permanece pendencia do Antigravity (ver CHECKPOINT_31 §7).

## 3. RECOMENDACAO (pendente decisao do Theo)
1. Manter migration 046 (grao zona) — nao e redundante.
2. Quando implementar T1.4 (Diretor IA territorial, `docs/PLANO_EXECUCAO_AGENTES.md`), a
   camada de resposta em grao MUNICIPIO deve consumir `vw_diretor_territorial_eleitoral` (039),
   nao reagregar `tse_votacao_secao` de novo.
3. Registrar em `docs/DIVISAO_AGENTES.md` (ou equivalente) que **grao zona = dono desta sessao
   (Claude Code + MCP)**, **grao municipio = dono do track Antigravity/Claude-sandboxed**, para
   nao haver terceira reimplementacao.

## 4. PEDIDO 02 -> Antigravity (registrado em docs/PEDIDO_ANTIGRAVITY_02_PR_PARTIDO.md)
Revisao do resultado do PEDIDO 01 (CHECKPOINT_31 nao cobre isso — e posterior a ele):
agregacao PR/2024/Vereador fechou com trava de sanidade OK (6.660.441 = 6.660.441, 399
municipios), **mas `sg_partido` veio vazio em 100% das linhas**, caindo no fallback
`SEM_PARTIDO` da query do PEDIDO 01. Isso e critico porque o Motor v1 (municipio E zona)
depende de `sg_partido` para calcular share do bloco partidario — PR fica sem sinal nenhum
para o modelo enquanto isso nao for corrigido.

Hipotese principal: PR entrou por import "direto dos originais do TSE" (fora do
pipeline SQLite/`import_tse_municipio_partido.py` usado para os demais), com layout de CSV
provavelmente diferente (eleicao municipal vs federal) causando mapeamento de coluna errado
para `sg_partido`.

PEDIDO 02 pede: isolar se o vazio esta na tabela crua (`tse_votacao_secao`) ou so na
agregacao; se estiver na crua, achar o script/coluna responsavel e corrigir; reprocessar so o
recorte PR/2024/cd_cargo=13. Criterio de aceite: >=95% das linhas com `sg_partido` preenchido.

## 5. Status desta sessao (resumo, detalhe completo nos commits da branch fase-3-map-clustering)
- Motor Territorial v1 (grao zona): migrations 045/046 + edge function `calcular-scores-v1`
  (shadow) — escritas, **ainda nao aplicadas no banco** (bloqueado por T0.1: rotacionar senha
  do Postgres, e agora tambem pelo PEDIDO 02 antes de rodar backtest com dado real de partido).
- Modulo `/campanhas` (multi-campanha) — implementado e commitado.
- Bug critico corrigido: `Map` do lucide-react sombreando o construtor global `Map`,
  quebrava o mount do React em todas as rotas.
- Pipeline `app/scripts/data/` vs `app/scripts/etl/` — investigado e DECIDIDO (nao era o
  `import_tse_municipio_partido.py`, esse so grava a fato; o duplicado real e
  `import_votacao_com_cargo.py`, que le SQLite legado pra gravar a crua). Meu `importar_tse.py`
  baixa direto do TSE, que e a propria fonte que o script deles recomenda como ideal. Decisao:
  RJ/SP/MG/PR ficam como estao; UFs novas migram pro caminho direto-do-TSE, portado pro padrao
  deles (etl_runs/checksum). Ver PEDIDO 03 (`docs/PEDIDO_ANTIGRAVITY_03_UNIFICAR_IMPORT_CRUA.md`).

## 6. PENDENCIAS (consolidado)
- Theo: rotacionar senha do Postgres (senha atual exposta em scripts legados na raiz E em
  chat, per CHECKPOINT_31 §9 risco 2 — dois motivos independentes para trocar).
- Antigravity: PEDIDO 02 (partido vazio PR).
- Claude (qualquer track): decidir e documentar donos por grao (zona vs municipio) antes de
  T1.4 para nao tríplice-implementar o Diretor Territorial.
