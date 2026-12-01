-- Protected marketplace purchases use the existing internal payment records.
-- No external provider, bank credentials, or real-money movement is introduced.

alter table public.offers
  add column source text not null default 'negotiated'
    check (source in ('negotiated', 'direct_purchase'));

create unique index transactions_internal_buyer_request_unique_idx
  on public.transactions (buyer_id, client_request_id)
  where channel = 'internal' and buyer_id is not null and client_request_id is not null;

alter table public.transaction_status_history
  drop constraint transaction_status_history_reason_code_check,
  add constraint transaction_status_history_reason_code_check check (reason_code in (
    'offer_accepted', 'cancelled_before_payment', 'external_close', 'payment_succeeded_simulated',
    'awaiting_delivery', 'seller_marked_delivered', 'buyer_confirmed_delivery', 'simulated_refund',
    'protected_purchase_started', 'admin_dispute_release', 'admin_dispute_refund'
  ));

alter table public.refunds
  drop constraint refunds_reason_code_check,
  add constraint refunds_reason_code_check check (reason_code in (
    'buyer_requested_simulation', 'admin_dispute_resolution'
  ));

create or replace function private.guard_transaction_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text := nullif(pg_catalog.current_setting('app.transaction_status_reason', true), '');
  v_is_dispute_settlement boolean := coalesce(nullif(
    pg_catalog.current_setting('app.transaction_dispute_settlement', true), ''
  ), 'false') = 'true';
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

  if not v_is_dispute_settlement and exists (
    select 1 from private.transaction_disputes as disputes
    where disputes.transaction_id = old.id and disputes.status = 'open'
  ) then
    raise exception using errcode = '55000', message = 'open dispute blocks transaction changes';
  end if;

  if not (
    (old.status = 'pending_payment' and new.status = 'cancelled' and v_reason = 'cancelled_before_payment')
    or (old.status = 'pending_payment' and new.status = 'paid' and v_reason = 'payment_succeeded_simulated')
    or (old.status = 'paid' and new.status = 'awaiting_delivery' and v_reason = 'awaiting_delivery')
    or (old.status = 'awaiting_delivery' and new.status = 'delivered' and v_reason = 'seller_marked_delivered')
    or (old.status = 'delivered' and new.status = 'completed' and v_reason = 'buyer_confirmed_delivery')
    or (old.status = 'awaiting_delivery' and new.status = 'refunded' and v_reason = 'simulated_refund')
    or (old.status in ('awaiting_delivery', 'delivered') and new.status = 'completed' and v_reason = 'admin_dispute_release' and v_is_dispute_settlement)
    or (old.status in ('awaiting_delivery', 'delivered') and new.status = 'refunded' and v_reason = 'admin_dispute_refund' and v_is_dispute_settlement)
  ) then
    raise exception using errcode = '42501', message = 'transaction transition not allowed';
  end if;
  return new;
end;
$$;

revoke all on function private.guard_transaction_update() from public, anon, authenticated, service_role;

create or replace function private.guard_payment_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_is_dispute_settlement boolean := coalesce(nullif(
    pg_catalog.current_setting('app.transaction_dispute_settlement', true), ''
  ), 'false') = 'true';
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
  if old.status = 'succeeded' and new.status = 'refunded'
     and not v_is_dispute_settlement
     and exists (
       select 1 from private.transaction_disputes as disputes
       where disputes.transaction_id = old.transaction_id and disputes.status = 'open'
     ) then
    raise exception using errcode = '55000', message = 'open dispute blocks refunds';
  end if;
  return new;
end;
$$;

revoke all on function private.guard_payment_update() from public, anon, authenticated, service_role;

create function public.start_protected_listing_purchase(
  p_listing_id uuid,
  p_expected_price_mxn_minor bigint,
  p_client_request_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_listing public.listings%rowtype;
  v_conversation_id uuid;
  v_offer_id uuid;
  v_transaction public.transactions%rowtype;
  v_listing_snapshot jsonb;
  v_now timestamptz := pg_catalog.clock_timestamp();
begin
  if v_actor is null then
    raise exception using errcode = '28000', message = 'authentication required';
  end if;
  if p_listing_id is null or p_client_request_id is null
     or p_expected_price_mxn_minor is null
     or p_expected_price_mxn_minor not between 0 and 999999999999 then
    raise exception using errcode = '22023', message = 'invalid purchase request';
  end if;

  select transactions.* into v_transaction
  from public.transactions as transactions
  where transactions.buyer_id = v_actor
    and transactions.client_request_id = p_client_request_id
    and transactions.channel = 'internal';
  if found then
    if v_transaction.listing_id <> p_listing_id then
      raise exception using errcode = '23505', message = 'purchase request key already used';
    end if;
    return pg_catalog.jsonb_build_object(
      'transaction_id', v_transaction.id, 'transaction_status', v_transaction.status,
      'client_request_id', v_transaction.client_request_id, 'idempotent', true
    );
  end if;

  select listings.* into v_listing
  from public.listings as listings
  where listings.id = p_listing_id
  for update;
  if not found then
    raise exception using errcode = '42501', message = 'listing unavailable';
  end if;

  select transactions.* into v_transaction
  from public.transactions as transactions
  where transactions.listing_id = p_listing_id
    and transactions.buyer_id = v_actor
    and transactions.channel = 'internal'
    and transactions.client_request_id is not null
    and transactions.status in ('pending_payment', 'paid', 'awaiting_delivery', 'delivered')
  order by transactions.created_at desc, transactions.id desc
  limit 1;
  if found then
    return pg_catalog.jsonb_build_object(
      'transaction_id', v_transaction.id, 'transaction_status', v_transaction.status,
      'client_request_id', v_transaction.client_request_id, 'idempotent', true
    );
  end if;

  if v_listing.status <> 'active'
     or v_listing.seller_id = v_actor
     or not private.user_is_eligible_to_publish(v_actor)
     or not private.user_is_eligible_to_publish(v_listing.seller_id) then
    raise exception using errcode = '42501', message = 'listing unavailable for protected purchase';
  end if;
  if v_listing.price_mxn_minor <> p_expected_price_mxn_minor then
    raise exception using errcode = '40001', message = 'listing price changed';
  end if;
  if exists (
    select 1 from public.user_blocks as blocks
    where (blocks.blocker_id = v_actor and blocks.blocked_id = v_listing.seller_id)
       or (blocks.blocker_id = v_listing.seller_id and blocks.blocked_id = v_actor)
  ) then
    raise exception using errcode = '42501', message = 'purchase unavailable';
  end if;
  if not private.consume_conversation_message_quota(v_actor) then
    raise exception using errcode = '55000', message = 'purchase message limit reached';
  end if;

  insert into public.conversations (listing_id, buyer_id, seller_id, listing_title_snapshot)
  values (v_listing.id, v_actor, v_listing.seller_id, v_listing.title)
  on conflict (listing_id, buyer_id) do nothing
  returning id into v_conversation_id;
  if v_conversation_id is null then
    select conversations.id into v_conversation_id
    from public.conversations as conversations
    where conversations.listing_id = v_listing.id and conversations.buyer_id = v_actor;
  end if;
  if v_conversation_id is null then
    raise exception using errcode = '40001', message = 'conversation creation conflict';
  end if;

  insert into public.conversation_participants (conversation_id, user_id, participant_role)
  values
    (v_conversation_id, v_actor, 'buyer'),
    (v_conversation_id, v_listing.seller_id, 'seller')
  on conflict (conversation_id, user_id) do nothing;

  select pg_catalog.jsonb_build_object(
    'listing_id', listings.id,
    'title', listings.title,
    'description', listings.description,
    'brand', listings.brand,
    'category', pg_catalog.jsonb_build_object(
      'id', categories.id, 'slug', categories.slug, 'name', categories.name
    ),
    'physical_condition', listings.physical_condition,
    'circularity_type', listings.circularity_type,
    'weight_grams', listings.weight_grams,
    'municipality', listings.municipality,
    'state', listings.state,
    'delivery_options', listings.delivery_options
  ) into v_listing_snapshot
  from public.listings as listings
  join public.categories as categories on categories.id = listings.category_id
  where listings.id = v_listing.id;

  insert into public.offers (
    conversation_id, from_user_id, to_user_id, client_request_id,
    amount_mxn_minor, currency, status, source, created_at, expires_at, responded_at
  ) values (
    v_conversation_id, v_actor, v_listing.seller_id, p_client_request_id,
    v_listing.price_mxn_minor, 'MXN', 'accepted', 'direct_purchase',
    v_now, v_now + interval '24 hours', v_now
  ) returning id into v_offer_id;

  perform pg_catalog.set_config('app.transaction_status_reason', 'protected_purchase_started', true);
  perform pg_catalog.set_config('app.transaction_status_actor_id', v_actor::text, true);
  insert into public.transactions (
    listing_id, conversation_id, offer_id, buyer_id, seller_id, channel,
    price_mxn_minor, listing_price_mxn_minor, currency, listing_snapshot,
    client_request_id, status, created_at, updated_at
  ) values (
    v_listing.id, v_conversation_id, v_offer_id, v_actor, v_listing.seller_id,
    'internal', v_listing.price_mxn_minor, v_listing.price_mxn_minor,
    'MXN', v_listing_snapshot, p_client_request_id, 'pending_payment', v_now, v_now
  ) returning * into v_transaction;

  perform pg_catalog.set_config('app.listing_status_reason', 'internal_transition', true);
  update public.listings set status = 'reserved'
  where id = v_listing.id and status = 'active';
  if not found then
    raise exception using errcode = '40001', message = 'listing reservation conflict';
  end if;

  perform 1
  from private.insert_conversation_message(
    v_conversation_id, v_actor,
    'Solicitud de compra protegida registrada. Consulta tus operaciones en Paradise para coordinar la entrega.',
    pg_catalog.gen_random_uuid()
  );

  return pg_catalog.jsonb_build_object(
    'transaction_id', v_transaction.id, 'transaction_status', v_transaction.status,
    'client_request_id', v_transaction.client_request_id, 'idempotent', false
  );
end;
$$;

revoke all on function public.start_protected_listing_purchase(uuid, bigint, uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.start_protected_listing_purchase(uuid, bigint, uuid) to authenticated;

create or replace function public.open_transaction_dispute(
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
    or v_transaction.status not in ('paid', 'awaiting_delivery', 'delivered')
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
    'disputeId', v_dispute.id, 'transactionId', v_dispute.transaction_id,
    'status', v_dispute.status, 'openedAt', v_dispute.opened_at
  );
end;
$$;

revoke all on function public.open_transaction_dispute(uuid, text, text)
  from public, anon, authenticated, service_role;
grant execute on function public.open_transaction_dispute(uuid, text, text) to authenticated;

create or replace function public.get_my_transaction_disputes()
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
    select disputes.*
    from private.transaction_disputes as disputes
    join public.transactions as transactions on transactions.id = disputes.transaction_id
    where (select auth.uid()) in (transactions.buyer_id, transactions.seller_id)
    order by disputes.opened_at desc, disputes.id desc
    limit 50
  ) as cases;
$$;
revoke all on function public.get_my_transaction_disputes()
  from public, anon, authenticated, service_role;
grant execute on function public.get_my_transaction_disputes() to authenticated;

create or replace function public.admin_list_transaction_disputes(
  p_limit smallint default 25,
  p_offset integer default 0
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
begin
  if not private.current_user_has_active_aal2_admin_permission('moderation') then
    raise exception 'Moderation required' using errcode = '42501';
  end if;
  if p_limit is null or p_limit not between 1 and 50
    or p_offset is null or p_offset not between 0 and 5000 then
    raise exception 'Invalid page' using errcode = '22023';
  end if;

  return (
    with eligible as (
      select cases.id, cases.transaction_id, cases.opened_by,
        cases.reason_code, cases.details, cases.opened_at,
        coalesce(nullif(transactions.listing_snapshot ->> 'title', ''), 'Artículo sin título') as item_title,
        transactions.status as transaction_status,
        transactions.price_mxn_minor as amount_mxn_minor,
        transactions.currency
      from private.transaction_disputes as cases
      join public.transactions as transactions on transactions.id = cases.transaction_id
      where cases.status = 'open'
        and v_actor not in (transactions.buyer_id, transactions.seller_id)
    ), page as (
      select * from eligible order by opened_at, id limit p_limit offset p_offset
    )
    select pg_catalog.jsonb_build_object(
      'total', (select pg_catalog.count(*)::text from eligible),
      'items', coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'disputeId', page.id,
        'transactionId', page.transaction_id,
        'reasonCode', page.reason_code,
        'details', page.details,
        'openedAt', page.opened_at,
        'itemTitle', page.item_title,
        'transactionStatus', page.transaction_status,
        'amountMxnMinor', page.amount_mxn_minor,
        'currency', page.currency
      ) order by page.opened_at, page.id) from page), '[]'::jsonb)
    )
  );
end;
$$;
revoke all on function public.admin_list_transaction_disputes(smallint, integer)
  from public, anon, authenticated, service_role;
grant execute on function public.admin_list_transaction_disputes(smallint, integer) to authenticated;

-- Generic moderation can no longer close a financial case without settling it.
revoke execute on function public.admin_resolve_transaction_dispute(uuid, text) from authenticated;

create function public.admin_settle_transaction_dispute(
  p_dispute_id uuid,
  p_decision text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_case private.transaction_disputes%rowtype;
  v_transaction public.transactions%rowtype;
  v_listing_id uuid;
  v_listing_status text;
  v_payment public.payments%rowtype;
  v_commission public.commissions%rowtype;
  v_event_id uuid;
  v_refund_id uuid;
  v_resolved_status text;
  v_now timestamptz := pg_catalog.clock_timestamp();
begin
  if not private.current_user_is_active_aal2_admin() then
    raise exception 'Full administrator access required' using errcode = '42501';
  end if;
  if p_dispute_id is null or p_decision not in ('release', 'refund') or p_decision is null then
    raise exception 'Invalid dispute decision' using errcode = '22023';
  end if;

  select transactions.listing_id into v_listing_id
  from private.transaction_disputes as disputes
  join public.transactions as transactions on transactions.id = disputes.transaction_id
  where disputes.id = p_dispute_id;
  if not found then
    raise exception 'Case unavailable' using errcode = '42501';
  end if;
  perform 1 from public.listings where id = v_listing_id for update;

  select transactions.* into v_transaction
  from private.transaction_disputes as disputes
  join public.transactions as transactions on transactions.id = disputes.transaction_id
  where disputes.id = p_dispute_id
  for update of transactions;
  select disputes.* into v_case
  from private.transaction_disputes as disputes
  where disputes.id = p_dispute_id
  for update;
  if not found or v_actor in (v_transaction.buyer_id, v_transaction.seller_id)
     or v_actor = v_case.opened_by then
    raise exception 'Case unavailable' using errcode = '42501';
  end if;

  if v_case.status <> 'open' then
    if (p_decision = 'release' and v_case.resolution_code = 'payment_released_to_seller')
       or (p_decision = 'refund' and v_case.resolution_code = 'refunded_to_buyer') then
      return pg_catalog.jsonb_build_object(
        'changed', false, 'decision', p_decision,
        'transaction_id', v_transaction.id, 'transaction_status', v_transaction.status
      );
    end if;
    raise exception 'Case already closed' using errcode = '22023';
  end if;
  if v_transaction.status not in ('awaiting_delivery', 'delivered') then
    raise exception 'Transaction is no longer active' using errcode = '55000';
  end if;

  select payments.* into v_payment
  from public.payments as payments
  where payments.transaction_id = v_transaction.id and payments.status = 'succeeded'
  for update;
  if not found then
    raise exception 'Protected payment unavailable' using errcode = '55000';
  end if;

  perform pg_catalog.set_config('app.transaction_dispute_settlement', 'true', true);
  perform pg_catalog.set_config('app.transaction_status_actor_id', v_actor::text, true);

  if p_decision = 'release' then
    perform pg_catalog.set_config('app.transaction_status_reason', 'admin_dispute_release', true);
    update public.transactions
    set status = 'completed', updated_at = pg_catalog.clock_timestamp()
    where id = v_transaction.id and status in ('awaiting_delivery', 'delivered');
    if not found then
      raise exception 'Transaction release conflict' using errcode = '40001';
    end if;
    perform pg_catalog.set_config('app.listing_status_reason', 'internal_transition', true);
    update public.listings set status = 'sold'
    where id = v_listing_id and status = 'reserved';
    if not found then
      raise exception 'Listing release conflict' using errcode = '40001';
    end if;
    v_resolved_status := 'completed';
    update private.transaction_disputes
    set status = 'resolved', resolved_at = v_now, resolved_by = v_actor,
        resolution_code = 'payment_released_to_seller'
    where id = p_dispute_id;
  else
    select commissions.* into v_commission
    from public.commissions as commissions
    where commissions.transaction_id = v_transaction.id and commissions.status = 'simulated'
    for update;
    if not found then
      raise exception 'Transaction commission unavailable' using errcode = '55000';
    end if;

    insert into public.payment_events (
      payment_id, provider_event_id, event_type, event_metadata, actor_id
    ) values (
      v_payment.id, 'paradise-dispute-refund:' || p_dispute_id::text,
      'refund_succeeded',
      pg_catalog.jsonb_build_object('reason', 'admin_dispute_resolution', 'dispute_id', p_dispute_id),
      v_actor
    ) returning id into v_event_id;

    insert into public.refunds (
      payment_id, transaction_id, buyer_id, payment_event_id,
      amount_mxn_minor, currency, status, mode, client_request_id, reason_code
    ) values (
      v_payment.id, v_transaction.id, v_transaction.buyer_id, v_event_id,
      v_payment.amount_mxn_minor, v_payment.currency, 'succeeded', 'simulated',
      pg_catalog.gen_random_uuid(), 'admin_dispute_resolution'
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
    set status = 'refunded', updated_at = pg_catalog.clock_timestamp()
    where id = v_payment.id and status = 'succeeded';
    if not found then
      raise exception 'Payment refund conflict' using errcode = '40001';
    end if;

    perform pg_catalog.set_config('app.transaction_status_reason', 'admin_dispute_refund', true);
    update public.transactions
    set status = 'refunded', updated_at = pg_catalog.clock_timestamp()
    where id = v_transaction.id and status in ('awaiting_delivery', 'delivered');
    if not found then
      raise exception 'Transaction refund conflict' using errcode = '40001';
    end if;

    perform pg_catalog.set_config('app.commission_status_reason', 'payment_refunded_simulated', true);
    update public.commissions
    set status = 'reversed', updated_at = pg_catalog.clock_timestamp()
    where transaction_id = v_transaction.id and status = 'simulated';
    if not found then
      raise exception 'Commission reversal conflict' using errcode = '40001';
    end if;

    v_listing_status := case
      when private.user_is_eligible_to_publish(v_transaction.seller_id) then 'active'
      else 'paused'
    end;
    perform pg_catalog.set_config('app.listing_status_reason', 'internal_transition', true);
    update public.listings set status = v_listing_status
    where id = v_listing_id and status = 'reserved';
    if not found then
      raise exception 'Listing refund conflict' using errcode = '40001';
    end if;
    v_resolved_status := 'refunded';
    update private.transaction_disputes
    set status = 'resolved', resolved_at = v_now, resolved_by = v_actor,
        resolution_code = 'refunded_to_buyer'
    where id = p_dispute_id;
  end if;

  insert into private.transaction_dispute_events (dispute_id, actor_id, action_code)
  values (p_dispute_id, v_actor, 'resolved');
  return pg_catalog.jsonb_build_object(
    'changed', true, 'decision', p_decision,
    'transaction_id', v_transaction.id, 'transaction_status', v_resolved_status,
    'refund_id', v_refund_id
  );
end;
$$;

revoke all on function public.admin_settle_transaction_dispute(uuid, text)
  from public, anon, authenticated, service_role;
grant execute on function public.admin_settle_transaction_dispute(uuid, text) to authenticated;
