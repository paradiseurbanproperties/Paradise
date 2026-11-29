-- Fase 10: mutaciones autenticadas de ofertas y transacciones.
-- Todas las operaciones de escritura se prueban en localhost.

create function public.create_listing_offer(
  p_conversation_id uuid,
  p_amount_mxn_minor bigint,
  p_client_request_id uuid,
  p_parent_offer_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_id uuid := (select auth.uid());
  v_listing_id uuid;
  v_recipient_id uuid;
  v_now timestamptz;
  v_conversation public.conversations%rowtype;
  v_listing public.listings%rowtype;
  v_offer public.offers%rowtype;
  v_existing public.offers%rowtype;
begin
  if v_actor_id is null then
    raise exception using errcode = '28000', message = 'authentication required';
  end if;
  if p_conversation_id is null or p_client_request_id is null
     or p_amount_mxn_minor is null or p_amount_mxn_minor not between 0 and 999999999999 then
    raise exception using errcode = '22023', message = 'invalid offer';
  end if;

  select offers.* into v_existing
  from public.offers as offers
  where offers.from_user_id = v_actor_id
    and offers.client_request_id = p_client_request_id;
  if found then
    if v_existing.conversation_id <> p_conversation_id
       or v_existing.amount_mxn_minor <> p_amount_mxn_minor
       or v_existing.parent_offer_id is distinct from p_parent_offer_id then
      raise exception using errcode = '23505', message = 'idempotency key already used';
    end if;
    return pg_catalog.jsonb_build_object(
      'offer_id', v_existing.id, 'status', v_existing.status, 'idempotent', true
    );
  end if;

  select conversations.listing_id into v_listing_id
  from public.conversations as conversations
  where conversations.id = p_conversation_id
    and v_actor_id in (conversations.buyer_id, conversations.seller_id);
  if not found then
    raise exception using errcode = '42501', message = 'conversation unavailable';
  end if;

  select listings.* into v_listing
  from public.listings as listings
  where listings.id = v_listing_id
  for update;
  if not found then
    raise exception using errcode = '42501', message = 'listing unavailable';
  end if;

  select conversations.* into v_conversation
  from public.conversations as conversations
  where conversations.id = p_conversation_id
  for update;
  if not found or v_actor_id not in (v_conversation.buyer_id, v_conversation.seller_id) then
    raise exception using errcode = '42501', message = 'conversation unavailable';
  end if;

  select offers.* into v_existing
  from public.offers as offers
  where offers.from_user_id = v_actor_id
    and offers.client_request_id = p_client_request_id;
  if found then
    if v_existing.conversation_id <> p_conversation_id
       or v_existing.amount_mxn_minor <> p_amount_mxn_minor
       or v_existing.parent_offer_id is distinct from p_parent_offer_id then
      raise exception using errcode = '23505', message = 'idempotency key already used';
    end if;
    return pg_catalog.jsonb_build_object(
      'offer_id', v_existing.id, 'status', v_existing.status, 'idempotent', true
    );
  end if;

  if v_listing.status <> 'active'
     or v_listing.seller_id <> v_conversation.seller_id
     or not private.user_is_eligible_to_publish(v_conversation.buyer_id)
     or not private.user_is_eligible_to_publish(v_conversation.seller_id) then
    raise exception using errcode = '42501', message = 'listing unavailable for offers';
  end if;
  if exists (
    select 1 from public.user_blocks as blocks
    where (blocks.blocker_id = v_conversation.buyer_id and blocks.blocked_id = v_conversation.seller_id)
       or (blocks.blocker_id = v_conversation.seller_id and blocks.blocked_id = v_conversation.buyer_id)
  ) then
    raise exception using errcode = '42501', message = 'offers unavailable';
  end if;

  v_now := pg_catalog.clock_timestamp();
  perform pg_catalog.set_config('app.offer_status_reason', 'expired', true);
  update public.offers as offers
  set status = 'expired', responded_at = v_now
  where offers.conversation_id = p_conversation_id
    and offers.status = 'pending'
    and offers.expires_at <= v_now;

  if p_parent_offer_id is null then
    if exists (
      select 1 from public.offers as offers
      where offers.conversation_id = p_conversation_id and offers.status = 'pending'
    ) then
      raise exception using errcode = '55000', message = 'a pending offer already exists';
    end if;
    v_recipient_id := case
      when v_actor_id = v_conversation.buyer_id then v_conversation.seller_id
      else v_conversation.buyer_id
    end;
  else
    select offers.* into v_offer
    from public.offers as offers
    where offers.id = p_parent_offer_id
      and offers.conversation_id = p_conversation_id
    for update;
    if not found then
      raise exception using errcode = '42501', message = 'parent offer unavailable';
    end if;
    if v_offer.status = 'expired' then
      return pg_catalog.jsonb_build_object(
        'offer_id', v_offer.id, 'status', 'expired', 'idempotent', false
      );
    end if;
    if v_offer.status <> 'pending' or v_offer.to_user_id <> v_actor_id then
      raise exception using errcode = '42501', message = 'counteroffer not allowed';
    end if;
    v_recipient_id := v_offer.from_user_id;
    perform pg_catalog.set_config('app.offer_status_reason', 'countered', true);
    update public.offers
    set status = 'countered', responded_at = v_now
    where id = v_offer.id;
  end if;

  insert into public.offers (
    conversation_id, from_user_id, to_user_id, parent_offer_id,
    client_request_id, amount_mxn_minor, currency, status, created_at, expires_at
  ) values (
    p_conversation_id, v_actor_id, v_recipient_id, p_parent_offer_id,
    p_client_request_id, p_amount_mxn_minor, 'MXN', 'pending', v_now, v_now + interval '24 hours'
  )
  on conflict (from_user_id, client_request_id) do nothing
  returning * into v_offer;

  if not found then
    select offers.* into v_existing
    from public.offers as offers
    where offers.from_user_id = v_actor_id
      and offers.client_request_id = p_client_request_id;
    if not found then
      raise exception using errcode = '23505', message = 'pending offer conflict';
    end if;
    if v_existing.conversation_id <> p_conversation_id
       or v_existing.amount_mxn_minor <> p_amount_mxn_minor
       or v_existing.parent_offer_id is distinct from p_parent_offer_id then
      raise exception using errcode = '23505', message = 'idempotency key already used';
    end if;
    return pg_catalog.jsonb_build_object(
      'offer_id', v_existing.id, 'status', v_existing.status, 'idempotent', true
    );
  end if;

  return pg_catalog.jsonb_build_object(
    'offer_id', v_offer.id, 'status', v_offer.status, 'expires_at', v_offer.expires_at,
    'idempotent', false
  );
end;
$$;

revoke all on function public.create_listing_offer(uuid, bigint, uuid, uuid) from public, anon, authenticated, service_role;
grant execute on function public.create_listing_offer(uuid, bigint, uuid, uuid) to authenticated;

create function public.respond_to_listing_offer(p_offer_id uuid, p_action text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_id uuid := (select auth.uid());
  v_listing_id uuid;
  v_now timestamptz;
  v_conversation public.conversations%rowtype;
  v_listing public.listings%rowtype;
  v_offer public.offers%rowtype;
  v_existing_transaction_id uuid;
  v_transaction_id uuid;
  v_listing_snapshot jsonb;
begin
  if v_actor_id is null then
    raise exception using errcode = '28000', message = 'authentication required';
  end if;
  if p_offer_id is null or p_action is null or p_action not in ('accept', 'reject', 'withdraw') then
    raise exception using errcode = '22023', message = 'invalid offer response';
  end if;

  select conversations.listing_id into v_listing_id
  from public.offers as offers
  join public.conversations as conversations on conversations.id = offers.conversation_id
  where offers.id = p_offer_id
    and v_actor_id in (offers.from_user_id, offers.to_user_id);
  if not found then
    raise exception using errcode = '42501', message = 'offer unavailable';
  end if;

  select listings.* into v_listing
  from public.listings as listings
  where listings.id = v_listing_id
  for update;
  if not found then
    raise exception using errcode = '42501', message = 'listing unavailable';
  end if;

  select conversations.* into v_conversation
  from public.conversations as conversations
  join public.offers as offers on offers.conversation_id = conversations.id
  where offers.id = p_offer_id and conversations.listing_id = v_listing_id
  for update of conversations;
  if not found then
    raise exception using errcode = '42501', message = 'conversation unavailable';
  end if;

  select offers.* into v_offer
  from public.offers as offers
  where offers.id = p_offer_id and offers.conversation_id = v_conversation.id
  for update;
  if not found or v_actor_id not in (v_offer.from_user_id, v_offer.to_user_id) then
    raise exception using errcode = '42501', message = 'offer unavailable';
  end if;

  if p_action = 'accept' and v_offer.status = 'accepted' and v_actor_id = v_offer.to_user_id then
    select transactions.id into v_existing_transaction_id
    from public.transactions as transactions
    where transactions.offer_id = v_offer.id;
    if found then
      return pg_catalog.jsonb_build_object(
        'offer_id', v_offer.id, 'status', v_offer.status,
        'transaction_id', v_existing_transaction_id, 'idempotent', true
      );
    end if;
  elsif p_action = 'reject' and v_offer.status = 'rejected' and v_actor_id = v_offer.to_user_id then
    return pg_catalog.jsonb_build_object('offer_id', v_offer.id, 'status', v_offer.status, 'idempotent', true);
  elsif p_action = 'withdraw' and v_offer.status = 'withdrawn' and v_actor_id = v_offer.from_user_id then
    return pg_catalog.jsonb_build_object('offer_id', v_offer.id, 'status', v_offer.status, 'idempotent', true);
  end if;

  if v_offer.status = 'expired' then
    return pg_catalog.jsonb_build_object('offer_id', v_offer.id, 'status', 'expired', 'idempotent', true);
  end if;
  if v_offer.status <> 'pending' then
    raise exception using errcode = '55000', message = 'offer is no longer pending';
  end if;

  v_now := pg_catalog.clock_timestamp();
  if v_offer.expires_at <= v_now then
    perform pg_catalog.set_config('app.offer_status_reason', 'expired', true);
    update public.offers
    set status = 'expired', responded_at = v_now
    where id = v_offer.id;
    return pg_catalog.jsonb_build_object('offer_id', v_offer.id, 'status', 'expired', 'idempotent', false);
  end if;

  if p_action in ('accept', 'reject') and v_actor_id <> v_offer.to_user_id then
    raise exception using errcode = '42501', message = 'only the recipient can respond';
  end if;
  if p_action = 'withdraw' and v_actor_id <> v_offer.from_user_id then
    raise exception using errcode = '42501', message = 'only the sender can withdraw';
  end if;

  if p_action = 'reject' or p_action = 'withdraw' then
    perform pg_catalog.set_config('app.offer_status_reason', p_action, true);
    update public.offers
    set status = case when p_action = 'reject' then 'rejected' else 'withdrawn' end,
        responded_at = v_now
    where id = v_offer.id;
    return pg_catalog.jsonb_build_object(
      'offer_id', v_offer.id,
      'status', case when p_action = 'reject' then 'rejected' else 'withdrawn' end,
      'idempotent', false
    );
  end if;

  if v_listing.status <> 'active'
     or v_listing.seller_id <> v_conversation.seller_id
     or not private.user_is_eligible_to_publish(v_conversation.buyer_id)
     or not private.user_is_eligible_to_publish(v_conversation.seller_id) then
    raise exception using errcode = '42501', message = 'listing unavailable for acceptance';
  end if;
  if exists (
    select 1 from public.user_blocks as blocks
    where (blocks.blocker_id = v_conversation.buyer_id and blocks.blocked_id = v_conversation.seller_id)
       or (blocks.blocker_id = v_conversation.seller_id and blocks.blocked_id = v_conversation.buyer_id)
  ) then
    raise exception using errcode = '42501', message = 'transaction unavailable';
  end if;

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

  perform pg_catalog.set_config('app.offer_status_reason', 'accepted', true);
  update public.offers
  set status = 'accepted', responded_at = v_now
  where id = v_offer.id;

  perform pg_catalog.set_config('app.transaction_status_reason', 'offer_accepted', true);
  insert into public.transactions (
    listing_id, conversation_id, offer_id, buyer_id, seller_id, channel,
    price_mxn_minor, listing_price_mxn_minor, currency, listing_snapshot,
    status, created_at, updated_at
  ) values (
    v_listing.id, v_conversation.id, v_offer.id, v_conversation.buyer_id,
    v_conversation.seller_id, 'internal', v_offer.amount_mxn_minor,
    v_listing.price_mxn_minor, 'MXN', v_listing_snapshot,
    'pending_payment', v_now, v_now
  ) returning id into v_transaction_id;

  perform pg_catalog.set_config('app.listing_status_reason', 'internal_transition', true);
  update public.listings
  set status = 'reserved'
  where id = v_listing.id and status = 'active';
  if not found then
    raise exception using errcode = '40001', message = 'listing reservation conflict';
  end if;

  return pg_catalog.jsonb_build_object(
    'offer_id', v_offer.id, 'status', 'accepted',
    'transaction_id', v_transaction_id, 'transaction_status', 'pending_payment',
    'idempotent', false
  );
end;
$$;

revoke all on function public.respond_to_listing_offer(uuid, text) from public, anon, authenticated, service_role;
grant execute on function public.respond_to_listing_offer(uuid, text) to authenticated;

create function public.cancel_market_transaction(p_transaction_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_id uuid := (select auth.uid());
  v_listing_id uuid;
  v_listing public.listings%rowtype;
  v_transaction public.transactions%rowtype;
  v_new_listing_status text;
  v_now timestamptz;
begin
  if v_actor_id is null then
    raise exception using errcode = '28000', message = 'authentication required';
  end if;
  if p_transaction_id is null then
    raise exception using errcode = '22023', message = 'transaction is required';
  end if;

  select transactions.listing_id into v_listing_id
  from public.transactions as transactions
  where transactions.id = p_transaction_id
    and v_actor_id in (transactions.buyer_id, transactions.seller_id);
  if not found then
    raise exception using errcode = '42501', message = 'transaction unavailable';
  end if;

  select listings.* into v_listing
  from public.listings as listings
  where listings.id = v_listing_id
  for update;
  if not found then
    raise exception using errcode = '42501', message = 'listing unavailable';
  end if;

  select transactions.* into v_transaction
  from public.transactions as transactions
  where transactions.id = p_transaction_id
    and v_actor_id in (transactions.buyer_id, transactions.seller_id)
  for update;
  if not found then
    raise exception using errcode = '42501', message = 'transaction unavailable';
  end if;
  if v_transaction.status = 'cancelled' then
    return pg_catalog.jsonb_build_object(
      'transaction_id', v_transaction.id, 'status', 'cancelled', 'idempotent', true
    );
  end if;
  if v_transaction.channel <> 'internal' or v_transaction.status <> 'pending_payment'
     or v_listing.status <> 'reserved' then
    raise exception using errcode = '55000', message = 'transaction cannot be cancelled';
  end if;

  v_now := pg_catalog.clock_timestamp();
  perform pg_catalog.set_config('app.transaction_status_reason', 'cancelled_before_payment', true);
  update public.transactions
  set status = 'cancelled', updated_at = v_now
  where id = v_transaction.id;

  v_new_listing_status := case
    when private.user_is_eligible_to_publish(v_transaction.seller_id) then 'active'
    else 'paused'
  end;
  perform pg_catalog.set_config('app.listing_status_reason', 'internal_transition', true);
  update public.listings
  set status = v_new_listing_status
  where id = v_listing.id and status = 'reserved';
  if not found then
    raise exception using errcode = '40001', message = 'listing cancellation conflict';
  end if;

  return pg_catalog.jsonb_build_object(
    'transaction_id', v_transaction.id, 'status', 'cancelled',
    'listing_status', v_new_listing_status, 'idempotent', false
  );
end;
$$;

revoke all on function public.cancel_market_transaction(uuid) from public, anon, authenticated, service_role;
grant execute on function public.cancel_market_transaction(uuid) to authenticated;

create function public.close_listing_externally(
  p_listing_id uuid,
  p_reported_amount_mxn_minor bigint,
  p_client_request_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_id uuid := (select auth.uid());
  v_listing public.listings%rowtype;
  v_existing public.transactions%rowtype;
  v_transaction_id uuid;
  v_listing_snapshot jsonb;
  v_now timestamptz;
begin
  if v_actor_id is null then
    raise exception using errcode = '28000', message = 'authentication required';
  end if;
  if p_listing_id is null or p_client_request_id is null
     or p_reported_amount_mxn_minor is null
     or p_reported_amount_mxn_minor not between 0 and 999999999999 then
    raise exception using errcode = '22023', message = 'invalid external close';
  end if;

  select transactions.* into v_existing
  from public.transactions as transactions
  where transactions.channel = 'external'
    and transactions.seller_id = v_actor_id
    and transactions.client_request_id = p_client_request_id;
  if found then
    if v_existing.listing_id <> p_listing_id
       or v_existing.price_mxn_minor <> p_reported_amount_mxn_minor then
      raise exception using errcode = '23505', message = 'idempotency key already used';
    end if;
    return pg_catalog.jsonb_build_object(
      'transaction_id', v_existing.id, 'status', v_existing.status, 'idempotent', true
    );
  end if;

  select listings.* into v_listing
  from public.listings as listings
  where listings.id = p_listing_id
  for update;
  if not found then
    raise exception using errcode = '42501', message = 'listing unavailable';
  end if;

  select transactions.* into v_existing
  from public.transactions as transactions
  where transactions.channel = 'external'
    and transactions.seller_id = v_actor_id
    and transactions.client_request_id = p_client_request_id;
  if found then
    if v_existing.listing_id <> p_listing_id
       or v_existing.price_mxn_minor <> p_reported_amount_mxn_minor then
      raise exception using errcode = '23505', message = 'idempotency key already used';
    end if;
    return pg_catalog.jsonb_build_object(
      'transaction_id', v_existing.id, 'status', v_existing.status, 'idempotent', true
    );
  end if;

  if v_listing.seller_id <> v_actor_id or v_listing.status <> 'active'
     or not private.user_is_eligible_to_publish(v_actor_id) then
    raise exception using errcode = '42501', message = 'listing unavailable for external close';
  end if;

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

  v_now := pg_catalog.clock_timestamp();
  perform pg_catalog.set_config('app.transaction_status_reason', 'external_close', true);
  insert into public.transactions (
    listing_id, buyer_id, seller_id, channel,
    price_mxn_minor, listing_price_mxn_minor, currency, listing_snapshot,
    client_request_id, status, created_at, updated_at
  ) values (
    v_listing.id, null, v_actor_id, 'external',
    p_reported_amount_mxn_minor, v_listing.price_mxn_minor, 'MXN', v_listing_snapshot,
    p_client_request_id, 'externally_closed', v_now, v_now
  ) returning id into v_transaction_id;

  perform pg_catalog.set_config('app.listing_status_reason', 'internal_transition', true);
  update public.listings
  set status = 'sold'
  where id = v_listing.id and status = 'active';
  if not found then
    raise exception using errcode = '40001', message = 'listing close conflict';
  end if;

  return pg_catalog.jsonb_build_object(
    'transaction_id', v_transaction_id, 'status', 'externally_closed', 'idempotent', false
  );
end;
$$;

revoke all on function public.close_listing_externally(uuid, bigint, uuid) from public, anon, authenticated, service_role;
grant execute on function public.close_listing_externally(uuid, bigint, uuid) to authenticated;
