-- A dispute is a separate case. Opening it never changes payment, commission,
-- delivery, or the commercial transaction status.
create table private.transaction_disputes (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  transaction_id uuid not null references public.transactions (id) on delete restrict,
  opened_by uuid references auth.users (id) on delete set null,
  reason_code text not null check (reason_code in (
    'item_not_received', 'not_as_described', 'payment_issue', 'other'
  )),
  details text not null check (pg_catalog.char_length(pg_catalog.btrim(details)) between 20 and 1000),
  status text not null default 'open' check (status in ('open', 'resolved', 'rejected')),
  opened_at timestamptz not null default pg_catalog.statement_timestamp(),
  resolved_at timestamptz,
  resolved_by uuid references auth.users (id) on delete set null,
  resolution_code text,
  constraint dispute_resolution_shape check (
    (status = 'open' and resolved_at is null and resolved_by is null and resolution_code is null)
    or (status <> 'open' and resolved_at is not null and resolution_code is not null)
  )
);
create unique index transaction_disputes_one_open_per_transaction
  on private.transaction_disputes (transaction_id) where status = 'open';
create index transaction_disputes_actor_date
  on private.transaction_disputes (opened_by, opened_at desc, id desc);
create index transaction_disputes_open_queue
  on private.transaction_disputes (opened_at, id) where status = 'open';

create table private.transaction_dispute_events (
  id bigint generated always as identity primary key,
  dispute_id uuid not null references private.transaction_disputes (id) on delete restrict,
  actor_id uuid references auth.users (id) on delete set null,
  action_code text not null check (action_code in ('opened', 'resolved', 'rejected')),
  created_at timestamptz not null default pg_catalog.statement_timestamp()
);
create index transaction_dispute_events_timeline
  on private.transaction_dispute_events (dispute_id, created_at, id);

alter table private.transaction_disputes enable row level security;
alter table private.transaction_dispute_events enable row level security;
revoke all on private.transaction_disputes, private.transaction_dispute_events
  from public, anon, authenticated, service_role;
revoke all on sequence private.transaction_dispute_events_id_seq
  from public, anon, authenticated, service_role;

create function public.open_transaction_dispute(
  p_transaction_id uuid,
  p_reason_code text,
  p_details text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_transaction public.transactions%rowtype;
  v_dispute private.transaction_disputes%rowtype;
begin
  if v_actor is null or p_transaction_id is null then
    raise exception 'Transaction unavailable' using errcode = '42501';
  end if;
  if p_reason_code is null or p_reason_code not in (
    'item_not_received', 'not_as_described', 'payment_issue', 'other'
  ) or p_details is null or pg_catalog.char_length(pg_catalog.btrim(p_details)) not between 20 and 1000 then
    raise exception 'Invalid dispute details' using errcode = '22023';
  end if;

  select transactions.* into v_transaction
  from public.transactions as transactions
  where transactions.id = p_transaction_id
  for update;
  if not found or v_transaction.channel <> 'internal'
    or v_transaction.status not in ('paid', 'awaiting_delivery', 'delivered', 'completed')
    or v_actor not in (v_transaction.buyer_id, v_transaction.seller_id) then
    raise exception 'Transaction unavailable' using errcode = '42501';
  end if;

  select disputes.* into v_dispute
  from private.transaction_disputes as disputes
  where disputes.transaction_id = p_transaction_id and disputes.status = 'open'
  for update;
  if not found then
    insert into private.transaction_disputes (transaction_id, opened_by, reason_code, details)
    values (p_transaction_id, v_actor, p_reason_code, pg_catalog.btrim(p_details))
    returning * into v_dispute;
    insert into private.transaction_dispute_events (dispute_id, actor_id, action_code)
    values (v_dispute.id, v_actor, 'opened');
  end if;

  return pg_catalog.jsonb_build_object(
    'disputeId', v_dispute.id,
    'transactionId', v_dispute.transaction_id,
    'status', v_dispute.status,
    'openedAt', v_dispute.opened_at
  );
end;
$$;
revoke all on function public.open_transaction_dispute(uuid, text, text)
  from public, anon, authenticated, service_role;
grant execute on function public.open_transaction_dispute(uuid, text, text) to authenticated;

create function public.get_my_transaction_disputes()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(pg_catalog.jsonb_agg(
    pg_catalog.jsonb_build_object(
      'disputeId', cases.id,
      'transactionId', cases.transaction_id,
      'reasonCode', cases.reason_code,
      'details', cases.details,
      'status', cases.status,
      'openedAt', cases.opened_at,
      'resolvedAt', cases.resolved_at,
      'resolutionCode', cases.resolution_code
    ) order by cases.opened_at desc, cases.id desc
  ), '[]'::jsonb)
  from (
    select disputes.* from private.transaction_disputes as disputes
    where disputes.opened_by = (select auth.uid())
    order by disputes.opened_at desc, disputes.id desc
    limit 50
  ) as cases;
$$;
revoke all on function public.get_my_transaction_disputes()
  from public, anon, authenticated, service_role;
grant execute on function public.get_my_transaction_disputes() to authenticated;
