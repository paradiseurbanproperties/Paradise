-- Índices pequeños para las cuatro FKs opcionales/combinadas de Fase 10.
create index offers_parent_conversation_idx
  on public.offers (parent_offer_id, conversation_id)
  where parent_offer_id is not null;

create index offer_status_history_actor_idx
  on public.offer_status_history (actor_id)
  where actor_id is not null;

create index transactions_offer_conversation_idx
  on public.transactions (offer_id, conversation_id)
  where offer_id is not null;

create index transaction_status_history_actor_idx
  on public.transaction_status_history (actor_id)
  where actor_id is not null;
