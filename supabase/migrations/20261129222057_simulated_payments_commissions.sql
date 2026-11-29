-- Fase 11: pagos académicos simulados, snapshot de comisión y libro compensatorio.
-- No conecta proveedores, no recibe datos de tarjeta y no registra dinero real.

create table public.commission_rules (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  rate_bps integer not null check (rate_bps between 0 and 10000),
  currency text not null default 'MXN' check (currency = 'MXN'),
  effective_from timestamptz not null,
  change_reason text not null check (change_reason in ('initial_platform_rate', 'admin_rate_change')),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default pg_catalog.clock_timestamp(),
  constraint commission_rules_effective_unique unique (effective_from)
);

create index commission_rules_creator_idx
  on public.commission_rules (created_by)
  where created_by is not null;

insert into public.commission_rules (rate_bps, currency, effective_from, change_reason)
values (1000, 'MXN', pg_catalog.clock_timestamp(), 'initial_platform_rate');

create table public.commissions (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  transaction_id uuid not null unique references public.transactions (id) on delete restrict,
  rule_id uuid not null references public.commission_rules (id) on delete restrict,
  rate_bps integer not null check (rate_bps between 0 and 10000),
  base_amount_mxn_minor bigint not null check (base_amount_mxn_minor between 0 and 999999999999),
  commission_amount_mxn_minor bigint not null check (commission_amount_mxn_minor between 0 and base_amount_mxn_minor),
  seller_net_mxn_minor bigint not null check (seller_net_mxn_minor between 0 and base_amount_mxn_minor),
  currency text not null default 'MXN' check (currency = 'MXN'),
  status text not null default 'pending'
    check (status in ('pending', 'simulated', 'cancelled', 'reversed')),
  created_at timestamptz not null default pg_catalog.clock_timestamp(),
  updated_at timestamptz not null default pg_catalog.clock_timestamp(),
  constraint commissions_amounts_balance check (
    commission_amount_mxn_minor + seller_net_mxn_minor = base_amount_mxn_minor
  )
);

create index commissions_status_created_idx on public.commissions (status, created_at desc);
create index commissions_rule_id_idx on public.commissions (rule_id);

create table public.commission_status_history (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  commission_id uuid not null references public.commissions (id) on delete restrict,
  previous_status text check (previous_status is null or previous_status in ('pending', 'simulated', 'cancelled', 'reversed')),
  new_status text not null check (new_status in ('pending', 'simulated', 'cancelled', 'reversed')),
  actor_id uuid references auth.users (id) on delete set null,
  reason_code text not null check (reason_code in ('transaction_created', 'transaction_cancelled', 'payment_succeeded_simulated', 'payment_refunded_simulated')),
  changed_at timestamptz not null default pg_catalog.clock_timestamp()
);

create index commission_status_history_timeline_idx
  on public.commission_status_history (commission_id, changed_at, id);
create index commission_status_history_actor_idx
  on public.commission_status_history (actor_id)
  where actor_id is not null;

create table public.payments (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  transaction_id uuid not null references public.transactions (id) on delete restrict,
  buyer_id uuid not null references public.profiles (id) on delete restrict,
  provider text not null default 'paradise_simulator' check (provider = 'paradise_simulator'),
  mode text not null default 'simulated' check (mode = 'simulated'),
  status text not null default 'pending'
    check (status in ('pending', 'succeeded', 'failed', 'cancelled', 'refunded')),
  amount_mxn_minor bigint not null check (amount_mxn_minor between 0 and 999999999999),
  currency text not null default 'MXN' check (currency = 'MXN'),
  client_request_id uuid not null,
  created_at timestamptz not null default pg_catalog.clock_timestamp(),
  updated_at timestamptz not null default pg_catalog.clock_timestamp(),
  constraint payments_buyer_request_unique unique (buyer_id, client_request_id),
  constraint payments_id_transaction_unique unique (id, transaction_id)
);

create unique index payments_one_open_attempt_per_transaction_idx
  on public.payments (transaction_id)
  where status = 'pending';
create unique index payments_one_success_per_transaction_idx
  on public.payments (transaction_id)
  where status in ('succeeded', 'refunded');
create index payments_buyer_created_idx on public.payments (buyer_id, created_at desc, id desc);
create index payments_transaction_created_idx on public.payments (transaction_id, created_at desc, id desc);

create table public.payment_events (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  payment_id uuid not null references public.payments (id) on delete restrict,
  provider_event_id text not null check (pg_catalog.length(provider_event_id) between 1 and 160),
  event_type text not null check (event_type in (
    'payment_pending', 'payment_succeeded', 'payment_failed', 'payment_cancelled', 'provider_error', 'refund_succeeded'
  )),
  event_metadata jsonb not null default '{}'::jsonb
    check (pg_catalog.jsonb_typeof(event_metadata) = 'object'),
  actor_id uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default pg_catalog.clock_timestamp(),
  constraint payment_events_provider_id_unique unique (provider_event_id),
  constraint payment_events_payment_type_unique unique (payment_id, event_type),
  constraint payment_events_id_payment_unique unique (id, payment_id)
);

create index payment_events_payment_created_idx on public.payment_events (payment_id, created_at, id);
create index payment_events_actor_idx on public.payment_events (actor_id) where actor_id is not null;

create table public.refunds (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  payment_id uuid not null unique references public.payments (id) on delete restrict,
  transaction_id uuid not null references public.transactions (id) on delete restrict,
  buyer_id uuid not null references public.profiles (id) on delete restrict,
  payment_event_id uuid not null unique references public.payment_events (id) on delete restrict,
  amount_mxn_minor bigint not null check (amount_mxn_minor between 0 and 999999999999),
  currency text not null default 'MXN' check (currency = 'MXN'),
  status text not null default 'succeeded' check (status = 'succeeded'),
  mode text not null default 'simulated' check (mode = 'simulated'),
  client_request_id uuid not null,
  reason_code text not null default 'buyer_requested_simulation' check (reason_code = 'buyer_requested_simulation'),
  created_at timestamptz not null default pg_catalog.clock_timestamp(),
  constraint refunds_buyer_request_unique unique (buyer_id, client_request_id),
  constraint refunds_id_payment_unique unique (id, payment_id)
);

create index refunds_transaction_created_idx on public.refunds (transaction_id, created_at desc);
create index refunds_buyer_created_idx on public.refunds (buyer_id, created_at desc);

create table public.financial_ledger (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  transaction_id uuid not null references public.transactions (id) on delete restrict,
  payment_id uuid not null references public.payments (id) on delete restrict,
  payment_event_id uuid not null references public.payment_events (id) on delete restrict,
  account_code text not null check (account_code in (
    'simulated_clearing', 'simulated_seller_net', 'simulated_platform_commission'
  )),
  direction text not null check (direction in ('debit', 'credit')),
  amount_mxn_minor bigint not null check (amount_mxn_minor > 0),
  currency text not null default 'MXN' check (currency = 'MXN'),
  mode text not null default 'simulated' check (mode = 'simulated'),
  reversal_of uuid references public.financial_ledger (id) on delete restrict,
  created_at timestamptz not null default pg_catalog.clock_timestamp(),
  constraint financial_ledger_event_account_unique unique (payment_event_id, account_code)
);

create unique index financial_ledger_one_reversal_idx
  on public.financial_ledger (reversal_of)
  where reversal_of is not null;
create index financial_ledger_transaction_created_idx
  on public.financial_ledger (transaction_id, created_at, id);
create index financial_ledger_payment_id_idx on public.financial_ledger (payment_id);
create index financial_ledger_event_id_idx on public.financial_ledger (payment_event_id);

alter table public.transactions
  drop constraint transactions_internal_external_shape,
  add constraint transactions_internal_external_shape check (
    (
      channel = 'internal'
      and conversation_id is not null
      and offer_id is not null
      and buyer_id is not null
      and buyer_id <> seller_id
      and status in ('pending_payment', 'cancelled', 'paid', 'awaiting_delivery', 'delivered', 'completed', 'refunded')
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
  );

alter table public.transaction_status_history
  drop constraint transaction_status_history_previous_status_check,
  drop constraint transaction_status_history_new_status_check,
  drop constraint transaction_status_history_reason_code_check,
  add constraint transaction_status_history_previous_status_check check (previous_status is null or previous_status in (
    'pending_payment', 'cancelled', 'externally_closed', 'paid', 'awaiting_delivery', 'delivered', 'completed', 'refunded'
  )),
  add constraint transaction_status_history_new_status_check check (new_status in (
    'pending_payment', 'cancelled', 'externally_closed', 'paid', 'awaiting_delivery', 'delivered', 'completed', 'refunded'
  )),
  add constraint transaction_status_history_reason_code_check check (reason_code in (
    'offer_accepted', 'cancelled_before_payment', 'external_close', 'payment_succeeded_simulated',
    'awaiting_delivery', 'seller_marked_delivered', 'buyer_confirmed_delivery', 'simulated_refund'
  ));

alter table public.commission_rules enable row level security;
alter table public.commissions enable row level security;
alter table public.commission_status_history enable row level security;
alter table public.payments enable row level security;
alter table public.payment_events enable row level security;
alter table public.refunds enable row level security;
alter table public.financial_ledger enable row level security;

create policy "Transaction participants read commissions"
on public.commissions for select to authenticated
using (
  exists (
    select 1 from public.transactions as transactions
    where transactions.id = commissions.transaction_id
      and (transactions.buyer_id = (select auth.uid()) or transactions.seller_id = (select auth.uid()))
  )
);

create policy "Transaction participants read commission history"
on public.commission_status_history for select to authenticated
using (
  exists (
    select 1 from public.commissions as commissions
    join public.transactions as transactions on transactions.id = commissions.transaction_id
    where commissions.id = commission_status_history.commission_id
      and (transactions.buyer_id = (select auth.uid()) or transactions.seller_id = (select auth.uid()))
  )
);

create policy "Transaction participants read payments"
on public.payments for select to authenticated
using (
  exists (
    select 1 from public.transactions as transactions
    where transactions.id = payments.transaction_id
      and (transactions.buyer_id = (select auth.uid()) or transactions.seller_id = (select auth.uid()))
  )
);

create policy "Transaction participants read payment events"
on public.payment_events for select to authenticated
using (
  exists (
    select 1 from public.payments as payments
    join public.transactions as transactions on transactions.id = payments.transaction_id
    where payments.id = payment_events.payment_id
      and (transactions.buyer_id = (select auth.uid()) or transactions.seller_id = (select auth.uid()))
  )
);

create policy "Transaction participants read refunds"
on public.refunds for select to authenticated
using (
  exists (
    select 1 from public.transactions as transactions
    where transactions.id = refunds.transaction_id
      and (transactions.buyer_id = (select auth.uid()) or transactions.seller_id = (select auth.uid()))
  )
);

revoke all on table public.commission_rules from public, anon, authenticated, service_role;
revoke all on table public.commissions from public, anon, authenticated, service_role;
revoke all on table public.commission_status_history from public, anon, authenticated, service_role;
revoke all on table public.payments from public, anon, authenticated, service_role;
revoke all on table public.payment_events from public, anon, authenticated, service_role;
revoke all on table public.refunds from public, anon, authenticated, service_role;
revoke all on table public.financial_ledger from public, anon, authenticated, service_role;
grant select on table public.commissions, public.commission_status_history,
  public.payments, public.payment_events, public.refunds to authenticated;

create function private.record_commission_status_history()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text;
  v_actor_id uuid;
begin
  if tg_op = 'UPDATE' and old.status is not distinct from new.status then
    return new;
  end if;

  v_reason := coalesce(
    nullif(pg_catalog.current_setting('app.commission_status_reason', true), ''),
    case when tg_op = 'INSERT' and new.status = 'cancelled' then 'transaction_cancelled'
         when tg_op = 'INSERT' then 'transaction_created' else new.status end
  );
  v_actor_id := coalesce(
    nullif(pg_catalog.current_setting('app.transaction_status_actor_id', true), '')::uuid,
    (select auth.uid())
  );

  insert into public.commission_status_history (
    commission_id, previous_status, new_status, actor_id, reason_code
  ) values (
    new.id, case when tg_op = 'INSERT' then null else old.status end,
    new.status, v_actor_id, v_reason
  );
  return new;
end;
$$;

revoke all on function private.record_commission_status_history() from public, anon, authenticated, service_role;

create trigger commissions_record_status_history
after insert or update on public.commissions
for each row execute function private.record_commission_status_history();

create function private.guard_commission_update()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_reason text := nullif(pg_catalog.current_setting('app.commission_status_reason', true), '');
begin
  if row(old.id, old.transaction_id, old.rule_id, old.rate_bps, old.base_amount_mxn_minor,
      old.commission_amount_mxn_minor, old.seller_net_mxn_minor, old.currency, old.created_at)
     is distinct from
     row(new.id, new.transaction_id, new.rule_id, new.rate_bps, new.base_amount_mxn_minor,
      new.commission_amount_mxn_minor, new.seller_net_mxn_minor, new.currency, new.created_at) then
    raise exception using errcode = '42501', message = 'commission snapshot is immutable';
  end if;
  if old.status = new.status or new.updated_at < old.updated_at then
    raise exception using errcode = '42501', message = 'commission transition not allowed';
  end if;
  if not (
    (old.status = 'pending' and new.status = 'simulated' and v_reason = 'payment_succeeded_simulated')
    or (old.status = 'pending' and new.status = 'cancelled' and v_reason = 'transaction_cancelled')
    or (old.status = 'simulated' and new.status = 'reversed' and v_reason = 'payment_refunded_simulated')
  ) then
    raise exception using errcode = '42501', message = 'commission transition not allowed';
  end if;
  return new;
end;
$$;

revoke all on function private.guard_commission_update() from public, anon, authenticated, service_role;

create trigger commissions_guard_update
before update on public.commissions
for each row execute function private.guard_commission_update();

create function private.reject_financial_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception using errcode = '42501', message = 'financial history is append-only';
end;
$$;

revoke all on function private.reject_financial_mutation() from public, anon, authenticated, service_role;

create trigger commission_rules_no_update_or_delete
before update or delete on public.commission_rules
for each row execute function private.reject_financial_mutation();
create trigger commission_history_no_update_or_delete
before update or delete on public.commission_status_history
for each row execute function private.reject_financial_mutation();
create trigger payment_events_no_update_or_delete
before update or delete on public.payment_events
for each row execute function private.reject_financial_mutation();
create trigger refunds_no_update_or_delete
before update or delete on public.refunds
for each row execute function private.reject_financial_mutation();
create trigger financial_ledger_no_update_or_delete
before update or delete on public.financial_ledger
for each row execute function private.reject_financial_mutation();

create function private.guard_payment_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if row(old.id, old.transaction_id, old.buyer_id, old.provider, old.mode,
      old.amount_mxn_minor, old.currency, old.client_request_id, old.created_at)
     is distinct from
     row(new.id, new.transaction_id, new.buyer_id, new.provider, new.mode,
      new.amount_mxn_minor, new.currency, new.client_request_id, new.created_at) then
    raise exception using errcode = '42501', message = 'payment snapshot is immutable';
  end if;
  if old.status = new.status or new.updated_at < old.updated_at then
    raise exception using errcode = '42501', message = 'payment transition not allowed';
  end if;
  if not (
    (old.status = 'pending' and new.status in ('succeeded', 'failed', 'cancelled'))
    or (old.status = 'succeeded' and new.status = 'refunded')
  ) then
    raise exception using errcode = '42501', message = 'payment transition not allowed';
  end if;
  return new;
end;
$$;

revoke all on function private.guard_payment_update() from public, anon, authenticated, service_role;
create trigger payments_guard_update before update on public.payments
for each row execute function private.guard_payment_update();

create or replace function private.record_transaction_status_history()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text;
  v_actor_id uuid;
begin
  if tg_op = 'UPDATE' and old.status is not distinct from new.status then
    return new;
  end if;

  v_reason := coalesce(
    nullif(pg_catalog.current_setting('app.transaction_status_reason', true), ''),
    case when tg_op = 'INSERT' then 'offer_accepted' else 'cancelled_before_payment' end
  );
  v_actor_id := coalesce(
    nullif(pg_catalog.current_setting('app.transaction_status_actor_id', true), '')::uuid,
    (select auth.uid())
  );

  insert into public.transaction_status_history (
    transaction_id, previous_status, new_status, actor_id, reason_code
  ) values (
    new.id, case when tg_op = 'INSERT' then null else old.status end,
    new.status, v_actor_id, v_reason
  );
  return new;
end;
$$;

create or replace function private.guard_transaction_update()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_reason text := nullif(pg_catalog.current_setting('app.transaction_status_reason', true), '');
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
  if new.updated_at < old.updated_at then
    raise exception using errcode = '42501', message = 'transaction update timestamp cannot move backwards';
  end if;
  if old.status = new.status then
    return new;
  end if;

  if not (
    (old.status = 'pending_payment' and new.status = 'cancelled' and v_reason = 'cancelled_before_payment')
    or (old.status = 'pending_payment' and new.status = 'paid' and v_reason = 'payment_succeeded_simulated')
    or (old.status = 'paid' and new.status = 'awaiting_delivery' and v_reason = 'awaiting_delivery')
    or (old.status = 'awaiting_delivery' and new.status = 'delivered' and v_reason = 'seller_marked_delivered')
    or (old.status = 'delivered' and new.status = 'completed' and v_reason = 'buyer_confirmed_delivery')
    or (old.status = 'awaiting_delivery' and new.status = 'refunded' and v_reason = 'simulated_refund')
  ) then
    raise exception using errcode = '42501', message = 'transaction transition not allowed';
  end if;
  return new;
end;
$$;

revoke all on function private.record_transaction_status_history() from public, anon, authenticated, service_role;
revoke all on function private.guard_transaction_update() from public, anon, authenticated, service_role;

create function private.record_transaction_commission()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := pg_catalog.clock_timestamp();
  v_rule public.commission_rules%rowtype;
  v_fee bigint;
begin
  if new.channel <> 'internal' then
    return new;
  end if;

  select rules.* into v_rule
  from public.commission_rules as rules
  where rules.effective_from <= v_now
  order by rules.effective_from desc
  limit 1
  for share;
  if not found then
    raise exception using errcode = '55000', message = 'no effective commission rule';
  end if;

  v_fee := pg_catalog.div(new.price_mxn_minor * v_rule.rate_bps::bigint + 5000, 10000);

  insert into public.commissions (
    transaction_id, rule_id, rate_bps, base_amount_mxn_minor,
    commission_amount_mxn_minor, seller_net_mxn_minor, currency, status
  ) values (
    new.id, v_rule.id, v_rule.rate_bps, new.price_mxn_minor,
    v_fee, new.price_mxn_minor - v_fee, new.currency,
    case when new.status = 'cancelled' then 'cancelled' else 'pending' end
  );
  return new;
end;
$$;

revoke all on function private.record_transaction_commission() from public, anon, authenticated, service_role;
create trigger transactions_record_commission
after insert on public.transactions
for each row execute function private.record_transaction_commission();

create function private.sync_commission_transaction_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.status = new.status then
    return new;
  end if;
  if new.status = 'cancelled' then
    perform pg_catalog.set_config('app.commission_status_reason', 'transaction_cancelled', true);
    update public.commissions
    set status = 'cancelled', updated_at = pg_catalog.clock_timestamp()
    where transaction_id = new.id and status = 'pending';
  end if;
  return new;
end;
$$;

revoke all on function private.sync_commission_transaction_status() from public, anon, authenticated, service_role;
create trigger transactions_sync_commission_status
after update of status on public.transactions
for each row execute function private.sync_commission_transaction_status();

insert into public.commissions (
  transaction_id, rule_id, rate_bps, base_amount_mxn_minor,
  commission_amount_mxn_minor, seller_net_mxn_minor, currency, status
)
select
  transactions.id,
  rules.id,
  rules.rate_bps,
  transactions.price_mxn_minor,
  pg_catalog.div(transactions.price_mxn_minor * rules.rate_bps::bigint + 5000, 10000),
  transactions.price_mxn_minor - pg_catalog.div(transactions.price_mxn_minor * rules.rate_bps::bigint + 5000, 10000),
  transactions.currency,
  case when transactions.status = 'cancelled' then 'cancelled' else 'pending' end
from public.transactions as transactions
cross join lateral (
  select commission_rules.id, commission_rules.rate_bps
  from public.commission_rules as commission_rules
  where commission_rules.effective_from <= transactions.created_at
  order by commission_rules.effective_from desc
  limit 1
) as rules
where transactions.channel = 'internal'
  and not exists (select 1 from public.commissions where transaction_id = transactions.id);

create function private.assert_financial_ledger_event_balanced()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_entry_count integer;
  v_balance numeric;
begin
  select
    pg_catalog.count(*)::integer,
    coalesce(pg_catalog.sum(
      case when ledger.direction = 'debit' then ledger.amount_mxn_minor else -ledger.amount_mxn_minor end
    ), 0)
  into v_entry_count, v_balance
  from public.financial_ledger as ledger
  where ledger.payment_event_id = new.payment_event_id;

  if v_entry_count < 2 or v_balance <> 0 then
    raise exception using errcode = '23514', message = 'financial event must have balanced ledger entries';
  end if;
  return new;
end;
$$;

revoke all on function private.assert_financial_ledger_event_balanced() from public, anon, authenticated, service_role;
create constraint trigger financial_ledger_event_balanced
after insert on public.financial_ledger
deferrable initially deferred
for each row execute function private.assert_financial_ledger_event_balanced();

create function public.process_simulated_payment(
  p_actor_user_id uuid,
  p_transaction_id uuid,
  p_client_request_id uuid,
  p_scenario text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_listing_id uuid;
  v_transaction public.transactions%rowtype;
  v_payment public.payments%rowtype;
  v_commission public.commissions%rowtype;
  v_payment_id uuid;
  v_event_id uuid;
  v_event_type text;
  v_payment_status text;
  v_transaction_status text;
  v_provider_event_id text;
  v_idempotent boolean := false;
  v_attempt_count integer;
  v_now timestamptz := pg_catalog.clock_timestamp();
begin
  if p_actor_user_id is null or p_transaction_id is null or p_client_request_id is null
     or p_scenario is null
     or p_scenario not in ('success', 'declined', 'pending', 'cancelled', 'provider_error') then
    raise exception using errcode = '22023', message = 'invalid simulated payment request';
  end if;

  select transactions.listing_id into v_listing_id
  from public.transactions as transactions
  where transactions.id = p_transaction_id
    and transactions.channel = 'internal'
    and transactions.buyer_id = p_actor_user_id;
  if not found then
    raise exception using errcode = '42501', message = 'payment unavailable';
  end if;

  perform 1 from public.listings where id = v_listing_id for update;
  if not found then
    raise exception using errcode = '42501', message = 'payment unavailable';
  end if;

  select transactions.* into v_transaction
  from public.transactions as transactions
  where transactions.id = p_transaction_id
    and transactions.buyer_id = p_actor_user_id
  for update;
  if not found then
    raise exception using errcode = '42501', message = 'payment unavailable';
  end if;

  select payments.* into v_payment
  from public.payments as payments
  where payments.buyer_id = p_actor_user_id
    and payments.client_request_id = p_client_request_id
  for update;
  if found then
    if v_payment.transaction_id <> p_transaction_id then
      raise exception using errcode = '23505', message = 'payment request key already used';
    end if;
    v_payment_id := v_payment.id;
  else
    if v_transaction.status <> 'pending_payment'
       or not private.user_is_eligible_to_publish(p_actor_user_id) then
      raise exception using errcode = '42501', message = 'payment unavailable';
    end if;

    select pg_catalog.count(*)::integer into v_attempt_count
    from public.payments as payments
    where payments.transaction_id = p_transaction_id
      and payments.created_at >= (v_now - interval '1 hour');
    if v_attempt_count >= 5 then
      raise exception using errcode = '55000', message = 'payment attempt limit reached';
    end if;
    if exists (
      select 1 from public.payments as payments
      where payments.transaction_id = p_transaction_id and payments.status = 'pending'
    ) then
      raise exception using errcode = '55000', message = 'an existing simulated payment is pending';
    end if;

    insert into public.payments (
      transaction_id, buyer_id, provider, mode, status,
      amount_mxn_minor, currency, client_request_id
    ) values (
      p_transaction_id, p_actor_user_id, 'paradise_simulator', 'simulated', 'pending',
      v_transaction.price_mxn_minor, v_transaction.currency, p_client_request_id
    ) returning id into v_payment_id;
    select payments.* into v_payment from public.payments as payments where payments.id = v_payment_id;
  end if;

  v_event_type := case p_scenario
    when 'success' then 'payment_succeeded'
    when 'declined' then 'payment_failed'
    when 'pending' then 'payment_pending'
    when 'cancelled' then 'payment_cancelled'
    else 'provider_error'
  end;
  v_provider_event_id := 'paradise-sim:' || p_client_request_id::text || ':' || v_event_type;

  select events.id into v_event_id
  from public.payment_events as events
  where events.provider_event_id = v_provider_event_id;
  if found then
    return pg_catalog.jsonb_build_object(
      'payment_id', v_payment_id, 'payment_status', v_payment.status,
      'transaction_status', v_transaction.status, 'mode', 'simulated',
      'idempotent', true
    );
  end if;

  if v_payment.status <> 'pending' or v_transaction.status <> 'pending_payment'
     or not private.user_is_eligible_to_publish(p_actor_user_id) then
    raise exception using errcode = '55000', message = 'simulated payment attempt is closed';
  end if;

  insert into public.payment_events (
    payment_id, provider_event_id, event_type, event_metadata, actor_id
  ) values (
    v_payment_id, v_provider_event_id, v_event_type,
    pg_catalog.jsonb_build_object('scenario', p_scenario, 'simulator_version', '1'),
    p_actor_user_id
  ) returning id into v_event_id;

  v_payment_status := case p_scenario
    when 'success' then 'succeeded'
    when 'declined' then 'failed'
    when 'cancelled' then 'cancelled'
    when 'provider_error' then 'failed'
    else 'pending'
  end;
  if v_payment_status <> 'pending' then
    update public.payments
    set status = v_payment_status, updated_at = v_now
    where id = v_payment_id;
  end if;

  v_transaction_status := v_transaction.status;
  if p_scenario = 'success' then
    select commissions.* into v_commission
    from public.commissions as commissions
    where commissions.transaction_id = p_transaction_id
    for update;
    if not found or v_commission.status <> 'pending' then
      raise exception using errcode = '55000', message = 'commission snapshot unavailable';
    end if;

    perform pg_catalog.set_config('app.transaction_status_actor_id', p_actor_user_id::text, true);
    perform pg_catalog.set_config('app.transaction_status_reason', 'payment_succeeded_simulated', true);
    update public.transactions
    set status = 'paid', updated_at = pg_catalog.clock_timestamp()
    where id = p_transaction_id and status = 'pending_payment';
    if not found then
      raise exception using errcode = '40001', message = 'transaction payment transition conflict';
    end if;

    perform pg_catalog.set_config('app.transaction_status_reason', 'awaiting_delivery', true);
    update public.transactions
    set status = 'awaiting_delivery', updated_at = pg_catalog.clock_timestamp()
    where id = p_transaction_id and status = 'paid';
    if not found then
      raise exception using errcode = '40001', message = 'transaction delivery transition conflict';
    end if;

    perform pg_catalog.set_config('app.commission_status_reason', 'payment_succeeded_simulated', true);
    update public.commissions
    set status = 'simulated', updated_at = pg_catalog.clock_timestamp()
    where transaction_id = p_transaction_id and status = 'pending';
    if not found then
      raise exception using errcode = '40001', message = 'commission transition conflict';
    end if;

    if v_payment.amount_mxn_minor > 0 then
      insert into public.financial_ledger (
        transaction_id, payment_id, payment_event_id, account_code, direction,
        amount_mxn_minor, currency, mode
      ) values (
        p_transaction_id, v_payment_id, v_event_id, 'simulated_clearing', 'debit',
        v_payment.amount_mxn_minor, v_payment.currency, 'simulated'
      );
      if v_commission.seller_net_mxn_minor > 0 then
        insert into public.financial_ledger (
          transaction_id, payment_id, payment_event_id, account_code, direction,
          amount_mxn_minor, currency, mode
        ) values (
          p_transaction_id, v_payment_id, v_event_id, 'simulated_seller_net', 'credit',
          v_commission.seller_net_mxn_minor, v_payment.currency, 'simulated'
        );
      end if;
      if v_commission.commission_amount_mxn_minor > 0 then
        insert into public.financial_ledger (
          transaction_id, payment_id, payment_event_id, account_code, direction,
          amount_mxn_minor, currency, mode
        ) values (
          p_transaction_id, v_payment_id, v_event_id, 'simulated_platform_commission', 'credit',
          v_commission.commission_amount_mxn_minor, v_payment.currency, 'simulated'
        );
      end if;
    end if;
    v_transaction_status := 'awaiting_delivery';
  end if;

  select payments.status into v_payment_status
  from public.payments as payments where payments.id = v_payment_id;

  return pg_catalog.jsonb_build_object(
    'payment_id', v_payment_id, 'payment_status', v_payment_status,
    'transaction_status', v_transaction_status, 'mode', 'simulated',
    'commission_amount_mxn_minor', case when p_scenario = 'success' then v_commission.commission_amount_mxn_minor else null end,
    'seller_net_mxn_minor', case when p_scenario = 'success' then v_commission.seller_net_mxn_minor else null end,
    'idempotent', v_idempotent
  );
end;
$$;

revoke all on function public.process_simulated_payment(uuid, uuid, uuid, text) from public, anon, authenticated, service_role;
grant execute on function public.process_simulated_payment(uuid, uuid, uuid, text) to service_role;

create function public.refund_simulated_payment(
  p_actor_user_id uuid,
  p_transaction_id uuid,
  p_client_request_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_listing_id uuid;
  v_transaction public.transactions%rowtype;
  v_payment public.payments%rowtype;
  v_commission public.commissions%rowtype;
  v_existing public.refunds%rowtype;
  v_event_id uuid;
  v_refund_id uuid;
  v_new_listing_status text;
  v_provider_event_id text;
  v_now timestamptz := pg_catalog.clock_timestamp();
begin
  if p_actor_user_id is null or p_transaction_id is null or p_client_request_id is null then
    raise exception using errcode = '22023', message = 'invalid simulated refund request';
  end if;

  select refunds.* into v_existing
  from public.refunds as refunds
  where refunds.buyer_id = p_actor_user_id
    and refunds.client_request_id = p_client_request_id;
  if found then
    if v_existing.transaction_id <> p_transaction_id then
      raise exception using errcode = '23505', message = 'refund request key already used';
    end if;
    return pg_catalog.jsonb_build_object(
      'refund_id', v_existing.id, 'transaction_id', v_existing.transaction_id,
      'status', v_existing.status, 'mode', v_existing.mode, 'idempotent', true
    );
  end if;

  select transactions.listing_id into v_listing_id
  from public.transactions as transactions
  where transactions.id = p_transaction_id
    and transactions.channel = 'internal'
    and transactions.buyer_id = p_actor_user_id;
  if not found then
    raise exception using errcode = '42501', message = 'refund unavailable';
  end if;
  perform 1 from public.listings where id = v_listing_id for update;

  select transactions.* into v_transaction
  from public.transactions as transactions
  where transactions.id = p_transaction_id and transactions.buyer_id = p_actor_user_id
  for update;
  select refunds.* into v_existing
  from public.refunds as refunds
  where refunds.buyer_id = p_actor_user_id
    and refunds.client_request_id = p_client_request_id;
  if found then
    if v_existing.transaction_id <> p_transaction_id then
      raise exception using errcode = '23505', message = 'refund request key already used';
    end if;
    return pg_catalog.jsonb_build_object(
      'refund_id', v_existing.id, 'transaction_id', v_existing.transaction_id,
      'status', v_existing.status, 'mode', v_existing.mode, 'idempotent', true
    );
  end if;
  if v_transaction.id is null or v_transaction.status <> 'awaiting_delivery'
     or not private.user_is_eligible_to_publish(p_actor_user_id) then
    raise exception using errcode = '55000', message = 'simulated refund is unavailable';
  end if;

  select payments.* into v_payment
  from public.payments as payments
  where payments.transaction_id = p_transaction_id and payments.status = 'succeeded'
  for update;
  if not found then
    raise exception using errcode = '55000', message = 'successful simulated payment unavailable';
  end if;

  select commissions.* into v_commission
  from public.commissions as commissions
  where commissions.transaction_id = p_transaction_id and commissions.status = 'simulated'
  for update;
  if not found then
    raise exception using errcode = '55000', message = 'simulated commission unavailable';
  end if;

  v_provider_event_id := 'paradise-sim-refund:' || p_client_request_id::text;
  insert into public.payment_events (
    payment_id, provider_event_id, event_type, event_metadata, actor_id
  ) values (
    v_payment.id, v_provider_event_id, 'refund_succeeded',
    pg_catalog.jsonb_build_object('scenario', 'refund_success', 'simulator_version', '1'),
    p_actor_user_id
  ) returning id into v_event_id;

  insert into public.refunds (
    payment_id, transaction_id, buyer_id, payment_event_id,
    amount_mxn_minor, currency, status, mode, client_request_id, reason_code
  ) values (
    v_payment.id, p_transaction_id, p_actor_user_id, v_event_id,
    v_payment.amount_mxn_minor, v_payment.currency, 'succeeded', 'simulated',
    p_client_request_id, 'buyer_requested_simulation'
  ) returning id into v_refund_id;

  insert into public.financial_ledger (
    transaction_id, payment_id, payment_event_id, account_code, direction,
    amount_mxn_minor, currency, mode, reversal_of
  )
  select
    original_entry.transaction_id, original_entry.payment_id, v_event_id,
    original_entry.account_code,
    case when original_entry.direction = 'debit' then 'credit' else 'debit' end,
    original_entry.amount_mxn_minor, original_entry.currency, 'simulated', original_entry.id
  from public.financial_ledger as original_entry
  join public.payment_events as original_event on original_event.id = original_entry.payment_event_id
  where original_entry.payment_id = v_payment.id
    and original_event.event_type = 'payment_succeeded';

  update public.payments
  set status = 'refunded', updated_at = v_now
  where id = v_payment.id and status = 'succeeded';
  if not found then
    raise exception using errcode = '40001', message = 'payment refund transition conflict';
  end if;

  perform pg_catalog.set_config('app.transaction_status_actor_id', p_actor_user_id::text, true);
  perform pg_catalog.set_config('app.transaction_status_reason', 'simulated_refund', true);
  update public.transactions
  set status = 'refunded', updated_at = pg_catalog.clock_timestamp()
  where id = p_transaction_id and status = 'awaiting_delivery';
  if not found then
    raise exception using errcode = '40001', message = 'transaction refund transition conflict';
  end if;

  perform pg_catalog.set_config('app.commission_status_reason', 'payment_refunded_simulated', true);
  update public.commissions
  set status = 'reversed', updated_at = pg_catalog.clock_timestamp()
  where transaction_id = p_transaction_id and status = 'simulated';
  if not found then
    raise exception using errcode = '40001', message = 'commission reversal conflict';
  end if;

  v_new_listing_status := case
    when private.user_is_eligible_to_publish(v_transaction.seller_id) then 'active'
    else 'paused'
  end;
  perform pg_catalog.set_config('app.listing_status_reason', 'internal_transition', true);
  update public.listings
  set status = v_new_listing_status
  where id = v_listing_id and status = 'reserved';
  if not found then
    raise exception using errcode = '40001', message = 'listing refund transition conflict';
  end if;

  return pg_catalog.jsonb_build_object(
    'refund_id', v_refund_id, 'transaction_id', p_transaction_id,
    'status', 'succeeded', 'mode', 'simulated', 'listing_status', v_new_listing_status,
    'idempotent', false
  );
end;
$$;

revoke all on function public.refund_simulated_payment(uuid, uuid, uuid) from public, anon, authenticated, service_role;
grant execute on function public.refund_simulated_payment(uuid, uuid, uuid) to service_role;

create function public.mark_market_transaction_delivered(p_transaction_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_id uuid := (select auth.uid());
  v_listing_id uuid;
  v_transaction public.transactions%rowtype;
begin
  if v_actor_id is null or p_transaction_id is null then
    raise exception using errcode = '28000', message = 'authentication required';
  end if;
  select transactions.listing_id into v_listing_id
  from public.transactions as transactions
  where transactions.id = p_transaction_id and transactions.seller_id = v_actor_id
    and transactions.channel = 'internal';
  if not found then
    raise exception using errcode = '42501', message = 'transaction unavailable';
  end if;
  perform 1 from public.listings where id = v_listing_id for update;
  select transactions.* into v_transaction
  from public.transactions as transactions
  where transactions.id = p_transaction_id and transactions.seller_id = v_actor_id
  for update;
  if not found then
    raise exception using errcode = '42501', message = 'transaction unavailable';
  end if;
  if v_transaction.status = 'delivered' then
    return pg_catalog.jsonb_build_object('transaction_id', v_transaction.id, 'status', v_transaction.status, 'idempotent', true);
  end if;
  if v_transaction.status <> 'awaiting_delivery'
     or not private.user_is_eligible_to_publish(v_actor_id)
     or not exists (
       select 1 from public.payments as payments
       where payments.transaction_id = p_transaction_id and payments.status = 'succeeded'
     ) then
    raise exception using errcode = '55000', message = 'transaction cannot be marked delivered';
  end if;
  perform pg_catalog.set_config('app.transaction_status_reason', 'seller_marked_delivered', true);
  update public.transactions
  set status = 'delivered', updated_at = pg_catalog.clock_timestamp()
  where id = p_transaction_id and status = 'awaiting_delivery';
  return pg_catalog.jsonb_build_object('transaction_id', p_transaction_id, 'status', 'delivered', 'idempotent', false);
end;
$$;

revoke all on function public.mark_market_transaction_delivered(uuid) from public, anon, authenticated, service_role;
grant execute on function public.mark_market_transaction_delivered(uuid) to authenticated;

create function public.complete_market_transaction(p_transaction_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_id uuid := (select auth.uid());
  v_listing_id uuid;
  v_transaction public.transactions%rowtype;
begin
  if v_actor_id is null or p_transaction_id is null then
    raise exception using errcode = '28000', message = 'authentication required';
  end if;
  select transactions.listing_id into v_listing_id
  from public.transactions as transactions
  where transactions.id = p_transaction_id and transactions.buyer_id = v_actor_id
    and transactions.channel = 'internal';
  if not found then
    raise exception using errcode = '42501', message = 'transaction unavailable';
  end if;
  perform 1 from public.listings where id = v_listing_id for update;
  select transactions.* into v_transaction
  from public.transactions as transactions
  where transactions.id = p_transaction_id and transactions.buyer_id = v_actor_id
  for update;
  if not found then
    raise exception using errcode = '42501', message = 'transaction unavailable';
  end if;
  if v_transaction.status = 'completed' then
    return pg_catalog.jsonb_build_object('transaction_id', v_transaction.id, 'status', v_transaction.status, 'idempotent', true);
  end if;
  if v_transaction.status <> 'delivered'
     or not private.user_is_eligible_to_publish(v_actor_id)
     or not exists (
       select 1 from public.payments as payments
       where payments.transaction_id = p_transaction_id and payments.status = 'succeeded'
     ) then
    raise exception using errcode = '55000', message = 'transaction cannot be completed';
  end if;
  perform pg_catalog.set_config('app.transaction_status_reason', 'buyer_confirmed_delivery', true);
  update public.transactions
  set status = 'completed', updated_at = pg_catalog.clock_timestamp()
  where id = p_transaction_id and status = 'delivered';
  if not found then
    raise exception using errcode = '40001', message = 'transaction completion conflict';
  end if;
  perform pg_catalog.set_config('app.listing_status_reason', 'internal_transition', true);
  update public.listings
  set status = 'sold'
  where id = v_listing_id and status = 'reserved';
  if not found then
    raise exception using errcode = '40001', message = 'listing completion conflict';
  end if;
  return pg_catalog.jsonb_build_object('transaction_id', p_transaction_id, 'status', 'completed', 'idempotent', false);
end;
$$;

revoke all on function public.complete_market_transaction(uuid) from public, anon, authenticated, service_role;
grant execute on function public.complete_market_transaction(uuid) to authenticated;
