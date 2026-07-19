-- 078: G6 — idempotência real no payment-webhook (UNIQUE anti-corrida)
--
-- PROBLEMA: payment-webhook faz check-then-insert em payment_webhook_events
-- sem UNIQUE(provider, provider_event_id). Dois deliveries paralelos do Asaas
-- criam 2 eventos + risco de 2 entitlements/chaves.
-- payment_entitlements também sem UNIQUE(order_id).
--
-- NÃO APLICA sozinha. Theo aplica + get_advisors.

-- 1) Dedup defensivo (mantém o mais antigo se houver colisão)
with dups as (
  select id,
         row_number() over (
           partition by provider, provider_event_id
           order by created_at asc nulls last, id asc
         ) as rn
  from public.payment_webhook_events
  where provider_event_id is not null
)
delete from public.payment_webhook_events e
using dups d
where e.id = d.id and d.rn > 1;

with dups_ent as (
  select id,
         row_number() over (
           partition by order_id
           order by created_at asc nulls last, id asc
         ) as rn
  from public.payment_entitlements
  where order_id is not null
)
delete from public.payment_entitlements e
using dups_ent d
where e.id = d.id and d.rn > 1;

-- 2) UNIQUE parcial: eventos com provider_event_id
create unique index if not exists uq_payment_webhook_events_provider_event
  on public.payment_webhook_events (provider, provider_event_id)
  where provider_event_id is not null;

comment on index public.uq_payment_webhook_events_provider_event is
  'G6: impede processamento duplicado do mesmo evento Asaas (corrida check-then-insert).';

-- 3) UNIQUE: um entitlement por pedido
create unique index if not exists uq_payment_entitlements_order_id
  on public.payment_entitlements (order_id)
  where order_id is not null;

comment on index public.uq_payment_entitlements_order_id is
  'G6: um entitlement por order_id — evita chave/acesso duplicado em retry de webhook.';
