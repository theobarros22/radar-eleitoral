# CHECKPOINT 12 — SPRINT FINAL / PASSO 01

Data: 14/06/2026

## Concluído

- Auditoria das migrations e Edge Functions.
- Proteção de autenticação adicionada em `analisar-crise` e `gerar-narrativa`.
- Cotas aplicadas em todas as funções caras de IA, notícias e scores.
- RLS multi-tenant corrigido no monitor reputacional.
- Migration reputacional convertida para fluxo não destrutivo.
- Pre-flight remoto somente leitura criado.
- Árvore de rotas regenerada.
- Erros TypeScript do War Room, rotas, scores e monitoramento corrigidos.
- TypeScript aprovado.
- Build de produção aprovado.

## Bloqueio atual

O histórico local possui migrations com versões duplicadas. Não executar
`supabase db push` antes de comparar com o histórico remoto.

Tentativas de execução automática do pre-flight:

- Supabase CLI não está instalado/autenticado nesta sessão.
- Não existe senha do banco ou access token salvo localmente.
- API remota e navegador automatizado foram bloqueados pelo ambiente.
- Nenhuma alteração foi feita no Supabase remoto.

## Próxima ação única

Executar no SQL Editor do Supabase:

`app/supabase/production/00_preflight_readonly.sql`

Salvar os resultados para definir a sequência exata de aplicação sem risco ao
banco existente.
