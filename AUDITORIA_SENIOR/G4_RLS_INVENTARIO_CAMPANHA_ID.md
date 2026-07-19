# G4 — Inventário RLS de tabelas com campanha_id / campaign_id

Revisão independente das migrations 073/074 + fecho na 076. Data: 19/07/2026 (código versionado; produção não tocada).

## Revisão 073 / 074

| Artefato | Veredito | Notas |
|---|---|---|
| `073` `fn_dossie_candidato` | **CONFIRMAR** | Guarda correta: `service_role` via JWT + `user_has_campaign_access` para authenticated. Mantém corpo do dossiê. |
| `073` `fn_decompor_meta` | **CONTESTAR** | Só `user_has_campaign_access` — `auth.uid()` é null em service_role → **motor via adminClient quebraria**. Fix incluso na **076**. |
| `074` security_invoker nas 3 views | **CONFIRMAR** | `vw_territorio_abandonado`, `vw_eficiencia_agenda`, `vw_cobertura_lideranca`. Idempotente se já aplicado em prod. |

**Ordem de apply recomendada:** 073 → 074 → 076 (076 patcha decompor_meta) → get_advisors.

## Inventário (versionado)

| Tabela | Coluna | RLS versionado? | Policy padrão member? | Ação |
|---|---|---|---|---|
| `candidato_perfil` | campanha_id | sim (005/007) | owner/role | OK |
| `campanha_territorios` | campanha_id | sim | owner/role | OK |
| `scores_territoriais` | campanha_id | sim | owner/role | OK |
| `recomendacoes` | campanha_id | sim | owner/role | OK |
| `relatorios` | campanha_id | sim | owner/role | OK |
| `inteligencia_territorial` | campanha_id | sim | owner | OK |
| `dossie_snapshots` | campanha_id | sim (046) | user_has_campaign_access | OK |
| `metas_campanha` / decomposições (048) | campanha_id | sim `*_member` | sim | OK |
| `liderancas` / `agendas` / `tarefas` | campanha_id | sim `*_member` (051) | sim | OK |
| `decisoes` | campanha_id | sim (051) | read+insert | OK |
| `situacao_diaria` | campanha_id | sim (052) | member | OK |
| `social_analytics` | campanha_id | sim (018/025) | owner-like | OK |
| `monitored_terms` / `reputation_*` / `crisis_alerts` / `monitoring_jobs` | campaign_id | sim (015) | user_has_campaign_access | OK |
| **`performance_redes_sociais`** | campanha_id | **NÃO (010)** | **não** | **076** |
| **`ia_cache`** | campaign_id | sim mas fraco (040) | insert só user_id | **076** reforça acesso campanha |
| **`score_snapshots` / `score_execucoes`** | campanha_id | sim (031) | só owner, sem members | **076** |
| **`facebook_observer_sessions`** | campanha_id (023) | parcial (superadmin) | sem member | **076** |
| TSE pré-agregações (`tse_*zona*`) | — | leitura authenticated | N/A (dado público) | OK |

## Aceite pós-076

```sql
-- performance_redes_sociais deve ter RLS + policy member
select relrowsecurity, relforcerowsecurity
from pg_class where relname = 'performance_redes_sociais';

select polname from pg_policy
where polrelid = 'public.performance_redes_sociais'::regclass;
```

Rodar `get_advisors` (security) depois de aplicar.
