-- 062: corrige o unique index da M-060 pra funcionar com ON CONFLICT
-- Motivo: testei o upsert real do varrer-noticias redeployado (17/07 noite)
-- e TODAS as 10 gravações falharam com "there is no unique or exclusion
-- constraint matching the ON CONFLICT specification". Causa: o indice da
-- M-060 e PARCIAL (where ativo and url_fonte is not null) -- Postgres so usa
-- indice parcial pra inferir ON CONFLICT (col1, col2) se a clausula WHERE for
-- repetida explicitamente na propria instrucao, o que o supabase-js upsert()
-- nao gera. Sem predicado a uniqueness funciona igual na pratica (NULL nunca
-- conflita com NULL em index unico do Postgres, entao url_fonte null nao
-- quebra nada).

drop index if exists public.uq_inteligencia_territorial_campanha_url;

create unique index if not exists uq_inteligencia_territorial_campanha_url
  on public.inteligencia_territorial (campanha_id, url_fonte);
