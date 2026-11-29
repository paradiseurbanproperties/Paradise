-- Fase 10: ofertas, reservas y transacciones comerciales.
-- Desarrollar y probar primero en la pila local. No aplicar nuevas versiones
-- de esta fase a Production sin autorización específica y validación completa.

alter table public.conversations
  add constraint conversations_id_listing_id_unique unique (id, listing_id);

create table public.offers (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  conversation_id uuid not null,
  from_user_id uuid not null,
  to_user_id uuid not null,
  parent_offer_id uuid,
  client_request_id uuid not null,
  amount_mxn_minor bigint not null,
  currency text not null default 'MXN' check (currency = 'MXN'),
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'rejected', 'withdrawn', 'countered', 'expired')),
  created_at timestamptz not null default pg_catalog.clock_timestamp(),
  expires_at timestamptz not null,
  responded_at timestamptz,
  constraint offers_non_self check (from_user_id <> to_user_id),
  constraint offers_amount_range check (amount_mxn_minor between 0 and 999999999999),
  constraint offers_expiration_after_creation check (expires_at > created_at),
  constraint offers_response_matches_status check (
    (status = 'pending' and responded_at is null)
    or (status <> 'pending' and responded_at is not null)
  ),
  constraint offers_sender_participant_fk foreign key (conversation_id, from_user_id)
    references public.conversation_participants (conversation_id, user_id) on delete cascade,
  constraint offers_recipient_participant_fk foreign key (conversation_id, to_user_id)
    references public.conversation_participants (conversation_id, user_id) on delete cascade,
  constraint offers_id_conversation_unique unique (id, conversation_id),
  constraint offers_parent_same_conversation_fk foreign key (parent_offer_id, conversation_id)
    references public.offers (id, conversation_id) on delete restrict
);

create unique index offers_sender_request_unique_idx
  on public.offers (from_user_id, client_request_id);
create unique index offers_one_pending_per_conversation_idx
  on public.offers (conversation_id)
  where status = 'pending';
create index offers_conversation_created_idx
  on public.offers (conversation_id, created_at desc, id desc);
create index offers_conversation_sender_idx
  on public.offers (conversation_id, from_user_id);
create index offers_conversation_recipient_idx
  on public.offers (conversation_id, to_user_id);
create index offers_recipient_pending_idx
  on public.offers (to_user_id, expires_at, created_at desc)
  where status = 'pending';

create table public.offer_status_history (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  offer_id uuid not null references public.offers (id) on delete restrict,
  previous_status text check (previous_status is null or previous_status in (
    'pending', 'accepted', 'rejected', 'withdrawn', 'countered', 'expired'
  )),
  new_status text not null check (new_status in (
    'pending', 'accepted', 'rejected', 'withdrawn', 'countered', 'expired'
  )),
  actor_id uuid references auth.users (id) on delete set null,
  reason_code text not null check (reason_code in (
    'created', 'accepted', 'rejected', 'withdrawn', 'countered', 'expired'
  )),
  changed_at timestamptz not null default pg_catalog.clock_timestamp()
);

create index offer_status_history_offer_changed_idx
  on public.offer_status_history (offer_id, changed_at, id);

create table public.transactions (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete restrict,
  conversation_id uuid,
  offer_id uuid unique,
  buyer_id uuid references public.profiles (id) on delete restrict,
  seller_id uuid not null references public.profiles (id) on delete restrict,
  channel text not null check (channel in ('internal', 'external')),
  price_mxn_minor bigint not null,
  listing_price_mxn_minor bigint not null,
  currency text not null default 'MXN' check (currency = 'MXN'),
  listing_snapshot jsonb not null,
  client_request_id uuid,
  status text not null check (status in ('pending_payment', 'cancelled', 'externally_closed')),
  created_at timestamptz not null default pg_catalog.clock_timestamp(),
  updated_at timestamptz not null default pg_catalog.clock_timestamp(),
  constraint transactions_price_range check (
    price_mxn_minor between 0 and 999999999999
    and listing_price_mxn_minor between 0 and 999999999999
  ),
  constraint transactions_snapshot_object check (pg_catalog.jsonb_typeof(listing_snapshot) = 'object'),
  constraint transactions_internal_external_shape check (
    (
      channel = 'internal'
      and conversation_id is not null
      and offer_id is not null
      and buyer_id is not null
      and buyer_id <> seller_id
      and status in ('pending_payment', 'cancelled')
    )
    or
    (
      channel = 'external'
      and conversation_id is null
      and offer_id is null
      and buyer_id is null
      and client_request_id is not null
      and status = 'externally_closed'
    )
  ),
  constraint transactions_conversation_listing_fk foreign key (conversation_id, listing_id)
    references public.conversations (id, listing_id) on delete restrict,
  constraint transactions_offer_conversation_fk foreign key (offer_id, conversation_id)
    references public.offers (id, conversation_id) on delete restrict
);

create unique index transactions_one_pending_per_listing_idx
  on public.transactions (listing_id)
  where status = 'pending_payment';
create unique index transactions_external_request_unique_idx
  on public.transactions (seller_id, client_request_id)
  where channel = 'external';
create index transactions_listing_created_idx
  on public.transactions (listing_id, created_at desc, id desc);
create index transactions_conversation_listing_idx
  on public.transactions (conversation_id, listing_id)
  where conversation_id is not null;
create index transactions_buyer_created_idx
  on public.transactions (buyer_id, created_at desc, id desc)
  where buyer_id is not null;
create index transactions_seller_created_idx
  on public.transactions (seller_id, created_at desc, id desc);

create table public.transaction_status_history (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  transaction_id uuid not null references public.transactions (id) on delete restrict,
  previous_status text check (previous_status is null or previous_status in (
    'pending_payment', 'cancelled', 'externally_closed'
  )),
  new_status text not null check (new_status in (
    'pending_payment', 'cancelled', 'externally_closed'
  )),
  actor_id uuid references auth.users (id) on delete set null,
  reason_code text not null check (reason_code in (
    'offer_accepted', 'cancelled_before_payment', 'external_close'
  )),
  changed_at timestamptz not null default pg_catalog.clock_timestamp()
);

create index transaction_status_history_transaction_changed_idx
  on public.transaction_status_history (transaction_id, changed_at, id);

alter table public.offers enable row level security;
alter table public.offer_status_history enable row level security;
alter table public.transactions enable row level security;
alter table public.transaction_status_history enable row level security;

create policy "Conversation participants read offers"
on public.offers for select to authenticated
using (
  exists (
    select 1 from public.conversation_participants as participants
    where participants.conversation_id = offers.conversation_id
      and participants.user_id = (select auth.uid())
  )
);

create policy "Conversation participants read offer status history"
on public.offer_status_history for select to authenticated
using (
  exists (
    select 1
    from public.offers as offers
    join public.conversation_participants as participants
      on participants.conversation_id = offers.conversation_id
    where offers.id = offer_status_history.offer_id
      and participants.user_id = (select auth.uid())
  )
);

create policy "Transaction participants read transactions"
on public.transactions for select to authenticated
using (buyer_id = (select auth.uid()) or seller_id = (select auth.uid()));

create policy "Transaction participants read transaction status history"
on public.transaction_status_history for select to authenticated
using (
  exists (
    select 1 from public.transactions as transactions
    where transactions.id = transaction_status_history.transaction_id
      and (transactions.buyer_id = (select auth.uid()) or transactions.seller_id = (select auth.uid()))
  )
);

revoke all on table public.offers from public, anon, authenticated, service_role;
revoke all on table public.offer_status_history from public, anon, authenticated, service_role;
revoke all on table public.transactions from public, anon, authenticated, service_role;
revoke all on table public.transaction_status_history from public, anon, authenticated, service_role;
grant select on table public.offers to authenticated;
grant select on table public.offer_status_history to authenticated;
grant select on table public.transactions to authenticated;
grant select on table public.transaction_status_history to authenticated;

create function private.reject_financial_history_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception using errcode = '42501', message = 'commercial history is append-only';
end;
$$;

revoke all on function private.reject_financial_history_mutation() from public, anon, authenticated, service_role;

create trigger offer_status_history_append_only
before update or delete on public.offer_status_history
for each row execute function private.reject_financial_history_mutation();

create trigger transaction_status_history_append_only
before update or delete on public.transaction_status_history
for each row execute function private.reject_financial_history_mutation();

create function private.record_offer_status_history()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text;
begin
  if tg_op = 'UPDATE' and old.status is not distinct from new.status then
    return new;
  end if;

  v_reason := case
    when tg_op = 'INSERT' then 'created'
    else coalesce(
      nullif(pg_catalog.current_setting('app.offer_status_reason', true), ''),
      new.status
    )
  end;

  insert into public.offer_status_history (
    offer_id, previous_status, new_status, actor_id, reason_code
  ) values (
    new.id,
    case when tg_op = 'INSERT' then null else old.status end,
    new.status,
    case when v_reason = 'expired' then null else (select auth.uid()) end,
    v_reason
  );
  return new;
end;
$$;

revoke all on function private.record_offer_status_history() from public, anon, authenticated, service_role;

create trigger offers_record_status_history
after insert or update on public.offers
for each row execute function private.record_offer_status_history();

create function private.record_transaction_status_history()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text;
begin
  if tg_op = 'UPDATE' and old.status is not distinct from new.status then
    return new;
  end if;

  v_reason := coalesce(
    nullif(pg_catalog.current_setting('app.transaction_status_reason', true), ''),
    case when tg_op = 'INSERT' then 'offer_accepted' else 'cancelled_before_payment' end
  );

  insert into public.transaction_status_history (
    transaction_id, previous_status, new_status, actor_id, reason_code
  ) values (
    new.id,
    case when tg_op = 'INSERT' then null else old.status end,
    new.status,
    (select auth.uid()),
    v_reason
  );
  return new;
end;
$$;

revoke all on function private.record_transaction_status_history() from public, anon, authenticated, service_role;

create trigger transactions_record_status_history
after insert or update on public.transactions
for each row execute function private.record_transaction_status_history();

create function private.guard_transaction_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if row(
    old.id, old.listing_id, old.conversation_id, old.offer_id, old.buyer_id,
    old.seller_id, old.channel, old.price_mxn_minor, old.listing_price_mxn_minor,
    old.currency, old.listing_snapshot, old.client_request_id, old.created_at
  ) is distinct from row(
    new.id, new.listing_id, new.conversation_id, new.offer_id, new.buyer_id,
    new.seller_id, new.channel, new.price_mxn_minor, new.listing_price_mxn_minor,
    new.currency, new.listing_snapshot, new.client_request_id, new.created_at
  ) then
    raise exception using errcode = '42501', message = 'commercial snapshot is immutable';
  end if;

  if old.status <> 'pending_payment' or new.status <> 'cancelled'
     or new.updated_at < old.updated_at then
    raise exception using errcode = '42501', message = 'transaction transition not allowed';
  end if;
  return new;
end;
$$;

revoke all on function private.guard_transaction_update() from public, anon, authenticated, service_role;

create trigger transactions_guard_update
before update on public.transactions
for each row execute function private.guard_transaction_update();
