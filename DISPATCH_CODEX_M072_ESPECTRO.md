# CODEX DISPATCH — Aplicar e auditar M-072 (fix partidos_espectro + 2 blocos)

## Contexto

Bug crítico achado pelo Theo (mora em Maricá/RJ, conhece a política real de lá):
o mapa Espectro Ideológico mostrava Maricá como "centro" quando na prática é
esquerda total (PT dominou prefeitura 91.789x27.755 e câmara). Duas causas:

1. `partidos_espectro.sg_partido` tinha grafia divergente da fonte real
   (`tse_votos_zona_candidato`) — `UNIAO` vs `UNIÃO`, `Republicanos` vs
   `REPUBLICANOS`, `Solidariedade` vs `SOLIDARIEDADE` (o próprio partido do
   Beny!), `PCdoB` vs `PC do B`, e ~9 partidos nunca cadastrados (DC,
   MOBILIZA, PMN, PMB, PSC, PRTB, PSTU, PCB, PCO). Isso excluía SILENCIOSAMENTE
   milhões de votos do índice (join não casava, sem erro).
2. `mv_espectro_por_zona` somava TODOS os cargos juntos (Presidente + Governador
   + Senador + Dep.Federal + Dep.Estadual + Prefeito + Vereador), diluindo
   resultado local com eleições estadual/nacional que podem divergir.

Theo sugeriu (e eu implementei): em vez de só filtrar pra cargo local, criar
DOIS blocos no mesmo dado (`cargo_grupo`), pra poder mostrar "cidade governada
pela esquerda localmente mas votou direita pra presidente/governador" —
informação estratégica real, não ruído.

- `local` = Prefeito(11) + Vereador(13)
- `estadual_federal` = Presidente(1) + Governador(3) + Senador(5) + Dep.Federal(6) + Dep.Estadual(7)

Migration já escrita: `app/supabase/migrations/072_fix_partidos_espectro_completo.sql`
(leia o arquivo inteiro antes de aplicar — tem o racional completo em comentário).

## Por que você (Codex) e não eu

O Theo pediu explicitamente pra "conferir e reconferir" esse fix com ajuda de
outros agentes antes de considerar fechado — classificação política é dado
sensível de produto pago, erro aqui é reputacional. Preciso de uma segunda
fonte independente validando os números, não só eu aplicando e conferindo
sozinho.

## Tarefas

**C-1. Aplicar a migration 072**
- Rodar via MCP/CLI Supabase (`apply_migration`, fica no histórico automático)
  OU `py app/scripts/apply_migration_psycopg2.py 072_fix_partidos_espectro_completo.sql`
  se preferir o script transacional já existente.
- Rodar `mcp__Supabase__get_advisors` (security) depois — regra permanente do
  projeto.

**C-2. Auditoria independente da lista de partidos**
- `SELECT DISTINCT sg_partido FROM tse_votos_zona_candidato WHERE sg_uf IN ('RJ','PR')`
  — comparar contra as sg_partido cadastradas na nova `partidos_espectro`.
  Reportar QUALQUER sg_partido real sem match (não deve sobrar nenhum).
- Checar duplicata: `SELECT sg_partido, count(*) FROM partidos_espectro GROUP BY 1 HAVING count(*)>1`
  — deve retornar zero linhas (UNIQUE constraint deveria já impedir, mas confirme).
- Comparar soma total de votos ANTES (cd_cargo in 1,3,5,6,7,11,13, sem join
  com partidos_espectro) vs DEPOIS (com join) pra RJ — a diferença hoje deve
  ser ~0 (antes era de milhões, por causa dos partidos não mapeados).

**C-3. Validar Maricá nos dois blocos**
- `cd_municipio` de Maricá: já sabido, mas confirme via
  `SELECT cd_municipio_tse FROM municipios_correspondencia WHERE sg_uf='RJ' AND nm_municipio ILIKE 'marica'`.
- `SELECT * FROM vw_indice_ideologico_municipio WHERE sg_uf='RJ' AND cd_municipio=<cd> ORDER BY cargo_grupo`
- Esperado: bloco `local` fortemente negativo (esquerda/extrema-esquerda,
  indice bem abaixo de -1.5). Bloco `estadual_federal` pode ficar mais neutro
  ou até positivo (Governador 2022 foi do PL em Maricá) — ESSA divergência
  entre os dois blocos é o resultado correto esperado, não um erro.
- Reportar os dois índices numéricos + classificação.

**C-4. Checar RPC/view em produção**
- Confirmar que `vw_indice_ideologico_municipio`/`vw_indice_ideologico_zona`
  respondem via REST/PostgREST sem erro de permissão (grants revisados na
  própria migration, mas confirme com `has_table_privilege` pra
  authenticated/anon/service_role).

## Regras do projeto (lembrete)

- Nenhuma policy/grant nova sem "executa" explícito do Theo — a migration já
  tem os grants dentro dela e JÁ foi revisada/escrita por mim, então aplicar
  ela como está conta como autorizada; não adicione grants extras por conta
  própria.
- Registrar M-072 no `HANDOFF_AGENTES.md` (padrão do dia).
- Não mexer em SP.

Reporte com números concretos (índices, contagens, diffs de votos) — não
aceito "parece ok", quero evidência de query.
