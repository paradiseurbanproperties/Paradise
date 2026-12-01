-- Credit an internal seller balance only after a protected sale is completed.
-- Transfer requests reserve that balance but never move money outside Paradise.

create table private.seller_wallet_accounts (
  seller_id uuid primary key references public.profiles (id) on delete restrict,
  available_mxn_minor bigint not null default 0
    check (available_mxn_minor between 0 and 999999999999),
  pending_transfer_mxn_minor bigint not null default 0
    check (pending_transfer_mxn_minor between 0 and 999999999999),
  updated_at timestamptz not null default pg_catalog.clock_timestamp()
);

create table private.seller_wallet_transfer_requests (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  seller_id uuid not null references public.profiles (id) on delete restrict,
  client_request_id uuid not null,
  amount_mxn_minor bigint not null check (amount_mxn_minor between 1 and 999999999999),
  status text not null default 'requested'
    check (status in ('requested', 'cancelled', 'rejected')),
  created_at timestamptz not null default pg_catalog.clock_timestamp(),
  resolved_at timestamptz,
  resolved_by uuid references public.profiles (id) on delete set null,
  constraint seller_wallet_transfer_requests_seller_key unique (seller_id, client_request_id),
  constraint seller_wallet_transfer_requests_id_seller_key unique (id, seller_id),
  constraint seller_wallet_transfer_requests_resolution_shape check (
    (status = 'requested' and resolved_at is null and resolved_by is null)
    or (status in ('cancelled', 'rejected') and resolved_at is not null)
  )
);

create index seller_wallet_transfer_requests_status_created_idx
  on private.seller_wallet_transfer_requests (status, created_at, id);
create index seller_wallet_transfer_requests_seller_created_idx
  on private.seller_wallet_transfer_requests (seller_id, created_at desc, id desc);

create table private.seller_wallet_entries (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  seller_id uuid not null references public.profiles (id) on delete restrict,
  transaction_id uuid references public.transactions (id) on delete restrict,
  transfer_request_id uuid,
  entry_type text not null check (entry_type in (
    'sale_release', 'transfer_requested', 'transfer_cancelled'
  )),
  direction text not null check (direction in ('credit', 'debit')),
  amount_mxn_minor bigint not null check (amount_mxn_minor between 1 and 999999999999),
  currency text not null default 'MXN' check (currency = 'MXN'),
  created_at timestamptz not null default pg_catalog.clock_timestamp(),
  constraint seller_wallet_entries_request_seller_fk
    foreign key (transfer_request_id, seller_id)
    references private.seller_wallet_transfer_requests (id, seller_id) on delete restrict,
  constraint seller_wallet_entries_reference_shape check (
    (entry_type = 'sale_release' and direction = 'credit'
      and transaction_id is not null and transfer_request_id is null)
    or (entry_type = 'transfer_requested' and direction = 'debit'
      and transaction_id is null and transfer_request_id is not null)
    or (entry_type = 'transfer_cancelled' and direction = 'credit'
      and transaction_id is null and transfer_request_id is not null)
  )
);

create unique index seller_wallet_entries_sale_release_unique_idx
  on private.seller_wallet_entries (transaction_id)
  where entry_type = 'sale_release';
create unique index seller_wallet_entries_transfer_request_unique_idx
  on private.seller_wallet_entries (transfer_request_id)
  where entry_type = 'transfer_requested';
create unique index seller_wallet_entries_transfer_cancel_unique_idx
  on private.seller_wallet_entries (transfer_request_id)
  where entry_type = 'transfer_cancelled';
create index seller_wallet_entries_seller_created_idx
  on private.seller_wallet_entries (seller_id, created_at desc, id desc);

revoke all on table private.seller_wallet_accounts,
  private.seller_wallet_transfer_requests,
  private.seller_wallet_entries
  from public, anon, authenticated, service_role;

create function private.credit_seller_wallet_for_completed_transaction()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_seller_id uuid;
  v_seller_net_mxn_minor bigint;
  v_commission_status text;
  v_entry_id uuid;
begin
  if old.status = 'completed' or new.status <> 'completed' or new.channel <> 'internal' then
    return new;
  end if;

  select transactions.seller_id, commissions.seller_net_mxn_minor, commissions.status
  into v_seller_id, v_seller_net_mxn_minor, v_commission_status
  from public.transactions as transactions
  join public.commissions as commissions on commissions.transaction_id = transactions.id
  where transactions.id = new.id;

  if not found or v_commission_status <> 'simulated'
     or not exists (
       select 1 from public.payments as payments
       where payments.transaction_id = new.id and payments.status = 'succeeded'
     ) then
    raise exception using errcode = '55000', message = 'completed sale cannot be credited to the internal wallet';
  end if;

  insert into private.seller_wallet_accounts (seller_id)
  values (v_seller_id)
  on conflict (seller_id) do nothing;

  if v_seller_net_mxn_minor = 0 then
    return new;
  end if;

  insert into private.seller_wallet_entries (
    seller_id, transaction_id, entry_type, direction, amount_mxn_minor
  ) values (
    v_seller_id, new.id, 'sale_release', 'credit', v_seller_net_mxn_minor
  ) on conflict do nothing
  returning id into v_entry_id;

  if v_entry_id is not null then
    update private.seller_wallet_accounts
    set available_mxn_minor = available_mxn_minor + v_seller_net_mxn_minor,
        updated_at = pg_catalog.clock_timestamp()
    where seller_id = v_seller_id;
  end if;
  return new;
end;
$$;

revoke all on function private.credit_seller_wallet_for_completed_transaction()
  from public, anon, authenticated, service_role;
create trigger credit_seller_wallet_after_transaction_completion
after update of status on public.transactions
for each row when (old.status is distinct from new.status and new.status = 'completed')
execute function private.credit_seller_wallet_for_completed_transaction();

create function private.resolve_seller_wallet_transfer_request(
  p_transfer_request_id uuid,
  p_actor_id uuid,
  p_resolution text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_request private.seller_wallet_transfer_requests%rowtype;
begin
  if p_transfer_request_id is null or p_actor_id is null or p_resolution is null
     or p_resolution not in ('cancelled', 'rejected') then
    raise exception using errcode = '22023', message = 'invalid transfer request resolution';
  end if;

  select requests.* into v_request
  from private.seller_wallet_transfer_requests as requests
  where requests.id = p_transfer_request_id;
  if not found then
    raise exception using errcode = '42501', message = 'transfer request unavailable';
  end if;

  if p_resolution = 'cancelled' and p_actor_id <> v_request.seller_id then
    raise exception using errcode = '42501', message = 'transfer request unavailable';
  end if;
  if p_resolution = 'rejected' and not private.current_user_is_active_aal2_admin() then
    raise exception using errcode = '42501', message = 'administrator access required';
  end if;

  perform 1 from private.seller_wallet_accounts as accounts
  where accounts.seller_id = v_request.seller_id
  for update;
  if not found then
    raise exception using errcode = '55000', message = 'wallet transfer reservation unavailable';
  end if;

  select requests.* into v_request
  from private.seller_wallet_transfer_requests as requests
  where requests.id = p_transfer_request_id
  for update;
  if not found then
    raise exception using errcode = '42501', message = 'transfer request unavailable';
  end if;

  if v_request.status in ('cancelled', 'rejected') then
    return pg_catalog.jsonb_build_object(
      'changed', false, 'request_id', v_request.id, 'status', v_request.status
    );
  end if;

  update private.seller_wallet_accounts
  set available_mxn_minor = available_mxn_minor + v_request.amount_mxn_minor,
      pending_transfer_mxn_minor = pending_transfer_mxn_minor - v_request.amount_mxn_minor,
      updated_at = pg_catalog.clock_timestamp()
  where seller_id = v_request.seller_id
    and pending_transfer_mxn_minor >= v_request.amount_mxn_minor;
  if not found then
    raise exception using errcode = '55000', message = 'wallet transfer reservation unavailable';
  end if;

  update private.seller_wallet_transfer_requests
  set status = p_resolution, resolved_at = pg_catalog.clock_timestamp(), resolved_by = p_actor_id
  where id = v_request.id and status = 'requested';
  if not found then
    raise exception using errcode = '40001', message = 'transfer request resolution conflict';
  end if;

  insert into private.seller_wallet_entries (
    seller_id, transfer_request_id, entry_type, direction, amount_mxn_minor
  ) values (
    v_request.seller_id, v_request.id, 'transfer_cancelled', 'credit', v_request.amount_mxn_minor
  );

  return pg_catalog.jsonb_build_object(
    'changed', true, 'request_id', v_request.id, 'status', p_resolution
  );
end;
$$;

revoke all on function private.resolve_seller_wallet_transfer_request(uuid, uuid, text)
  from public, anon, authenticated, service_role;

create function public.get_my_seller_wallet()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_actor_id uuid := (select auth.uid());
  v_wallet private.seller_wallet_accounts%rowtype;
begin
  if v_actor_id is null then
    raise exception using errcode = '28000', message = 'authentication required';
  end if;

  select accounts.* into v_wallet
  from private.seller_wallet_accounts as accounts
  where accounts.seller_id = v_actor_id;

  return pg_catalog.jsonb_build_object(
    'availableMxnMinor', coalesce(v_wallet.available_mxn_minor, 0),
    'pendingTransferMxnMinor', coalesce(v_wallet.pending_transfer_mxn_minor, 0),
    'entries', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'id', page.id,
        'entryType', page.entry_type,
        'direction', page.direction,
        'amountMxnMinor', page.amount_mxn_minor,
        'createdAt', page.created_at,
        'itemTitle', page.item_title
      ) order by page.created_at desc, page.id desc)
      from (
        select entries.id, entries.entry_type, entries.direction, entries.amount_mxn_minor,
          entries.created_at,
          coalesce(nullif(transactions.listing_snapshot ->> 'title', ''), 'Movimiento de cartera') as item_title
        from private.seller_wallet_entries as entries
        left join public.transactions as transactions on transactions.id = entries.transaction_id
        where entries.seller_id = v_actor_id
        order by entries.created_at desc, entries.id desc
        limit 50
      ) as page
    ), '[]'::jsonb),
    'requests', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'id', page.id,
        'amountMxnMinor', page.amount_mxn_minor,
        'status', page.status,
        'createdAt', page.created_at,
        'resolvedAt', page.resolved_at
      ) order by page.created_at desc, page.id desc)
      from (
        select requests.id, requests.amount_mxn_minor, requests.status,
          requests.created_at, requests.resolved_at
        from private.seller_wallet_transfer_requests as requests
        where requests.seller_id = v_actor_id
        order by requests.created_at desc, requests.id desc
        limit 25
      ) as page
    ), '[]'::jsonb)
  );
end;
$$;
revoke all on function public.get_my_seller_wallet() from public, anon, authenticated, service_role;
grant execute on function public.get_my_seller_wallet() to authenticated;

create function public.request_seller_wallet_transfer(
  p_amount_mxn_minor bigint,
  p_client_request_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_id uuid := (select auth.uid());
  v_request private.seller_wallet_transfer_requests%rowtype;
begin
  if v_actor_id is null then
    raise exception using errcode = '28000', message = 'authentication required';
  end if;
  if p_client_request_id is null or p_amount_mxn_minor is null
     or p_amount_mxn_minor not between 1 and 999999999999 then
    raise exception using errcode = '22023', message = 'invalid transfer request';
  end if;
  if not private.user_is_eligible_to_publish(v_actor_id) then
    raise exception using errcode = '42501', message = 'verified active account required';
  end if;

  select requests.* into v_request
  from private.seller_wallet_transfer_requests as requests
  where requests.seller_id = v_actor_id and requests.client_request_id = p_client_request_id;
  if found then
    if v_request.amount_mxn_minor <> p_amount_mxn_minor then
      raise exception using errcode = '23505', message = 'transfer request key already used';
    end if;
    return pg_catalog.jsonb_build_object(
      'request_id', v_request.id, 'status', v_request.status, 'idempotent', true
    );
  end if;

  select accounts.seller_id into v_actor_id
  from private.seller_wallet_accounts as accounts
  where accounts.seller_id = v_actor_id
  for update;
  if not found then
    raise exception using errcode = '55000', message = 'wallet balance unavailable';
  end if;

  select requests.* into v_request
  from private.seller_wallet_transfer_requests as requests
  where requests.seller_id = v_actor_id and requests.client_request_id = p_client_request_id;
  if found then
    if v_request.amount_mxn_minor <> p_amount_mxn_minor then
      raise exception using errcode = '23505', message = 'transfer request key already used';
    end if;
    return pg_catalog.jsonb_build_object(
      'request_id', v_request.id, 'status', v_request.status, 'idempotent', true
    );
  end if;

  update private.seller_wallet_accounts
  set available_mxn_minor = available_mxn_minor - p_amount_mxn_minor,
      pending_transfer_mxn_minor = pending_transfer_mxn_minor + p_amount_mxn_minor,
      updated_at = pg_catalog.clock_timestamp()
  where seller_id = v_actor_id and available_mxn_minor >= p_amount_mxn_minor;
  if not found then
    raise exception using errcode = '55000', message = 'insufficient available wallet balance';
  end if;

  insert into private.seller_wallet_transfer_requests (
    seller_id, client_request_id, amount_mxn_minor
  ) values (
    v_actor_id, p_client_request_id, p_amount_mxn_minor
  ) returning * into v_request;

  insert into private.seller_wallet_entries (
    seller_id, transfer_request_id, entry_type, direction, amount_mxn_minor
  ) values (
    v_actor_id, v_request.id, 'transfer_requested', 'debit', p_amount_mxn_minor
  );

  return pg_catalog.jsonb_build_object(
    'request_id', v_request.id, 'status', v_request.status, 'idempotent', false
  );
end;
$$;
revoke all on function public.request_seller_wallet_transfer(bigint, uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.request_seller_wallet_transfer(bigint, uuid) to authenticated;

create function public.cancel_my_seller_wallet_transfer(p_transfer_request_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_id uuid := (select auth.uid());
begin
  if v_actor_id is null then
    raise exception using errcode = '28000', message = 'authentication required';
  end if;
  return private.resolve_seller_wallet_transfer_request(p_transfer_request_id, v_actor_id, 'cancelled');
end;
$$;
revoke all on function public.cancel_my_seller_wallet_transfer(uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.cancel_my_seller_wallet_transfer(uuid) to authenticated;

create function public.admin_list_seller_wallet_transfer_requests()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.current_user_is_active_aal2_admin() then
    raise exception using errcode = '42501', message = 'administrator access required';
  end if;

  return coalesce((
    select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
      'requestId', page.id,
      'sellerId', page.seller_id,
      'sellerUsername', page.username,
      'sellerName', page.display_name,
      'amountMxnMinor', page.amount_mxn_minor,
      'createdAt', page.created_at
    ) order by page.created_at, page.id)
    from (
      select requests.id, requests.seller_id, profiles.username, profiles.display_name,
        requests.amount_mxn_minor, requests.created_at
      from private.seller_wallet_transfer_requests as requests
      join public.profiles as profiles on profiles.id = requests.seller_id
      where requests.status = 'requested'
      order by requests.created_at, requests.id
      limit 100
    ) as page
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.admin_list_seller_wallet_transfer_requests()
  from public, anon, authenticated, service_role;
grant execute on function public.admin_list_seller_wallet_transfer_requests() to authenticated;

create function public.admin_reject_seller_wallet_transfer(p_transfer_request_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.current_user_is_active_aal2_admin() then
    raise exception using errcode = '42501', message = 'administrator access required';
  end if;
  return private.resolve_seller_wallet_transfer_request(
    p_transfer_request_id, (select auth.uid()), 'rejected'
  );
end;
$$;
revoke all on function public.admin_reject_seller_wallet_transfer(uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.admin_reject_seller_wallet_transfer(uuid) to authenticated;

comment on table private.seller_wallet_accounts is
  'Internal balances representing eligible completed marketplace sales. Not redeemable by this schema.';
comment on table private.seller_wallet_transfer_requests is
  'Internal requests only. No payment provider, bank data, or money movement is attached.';
