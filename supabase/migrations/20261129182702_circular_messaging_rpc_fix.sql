-- Corrección forward-only de la migración local de mensajería.
-- El parámetro OUT conversation_id choca con el target no calificado del ON CONFLICT.

create or replace function public.start_listing_conversation(
  p_listing_id uuid,
  p_body text,
  p_client_message_id uuid
)
returns table (conversation_id uuid, message_id uuid, sent_at timestamptz, rate_limited boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_seller_id uuid;
  v_listing_title text;
  v_conversation_id uuid;
  v_message_id uuid;
  v_sent_at timestamptz;
  v_existing_listing_id uuid;
begin
  if v_user_id is null then
    raise exception using errcode = '28000', message = 'authentication required';
  end if;

  if p_listing_id is null or p_client_message_id is null
     or p_body is null or pg_catalog.char_length(pg_catalog.btrim(p_body)) not between 1 and 2000
     or p_body <> pg_catalog.btrim(p_body) then
    raise exception using errcode = '22023', message = 'invalid message';
  end if;

  select conversations.id, conversations.listing_id, messages.id, messages.created_at
    into v_conversation_id, v_existing_listing_id, v_message_id, v_sent_at
    from public.messages as messages
    join public.conversations as conversations on conversations.id = messages.conversation_id
    where messages.sender_id = v_user_id
      and messages.client_message_id = p_client_message_id;
  if found then
    if v_existing_listing_id <> p_listing_id then
      raise exception using errcode = '23505', message = 'idempotency key already used';
    end if;
    return query select v_conversation_id, v_message_id, v_sent_at, false;
    return;
  end if;

  if not private.user_is_eligible_to_publish(v_user_id) then
    raise exception using errcode = '42501', message = 'verified active account required';
  end if;

  select listings.seller_id, listings.title
    into v_seller_id, v_listing_title
    from public.listings as listings
    where listings.id = p_listing_id and listings.status = 'active'
    for update;
  if not found or v_user_id = v_seller_id
     or not private.user_is_eligible_to_publish(v_seller_id) then
    raise exception using errcode = '42501', message = 'listing conversation unavailable';
  end if;

  if exists (
    select 1 from public.user_blocks as blocks
    where (blocks.blocker_id = v_user_id and blocks.blocked_id = v_seller_id)
       or (blocks.blocker_id = v_seller_id and blocks.blocked_id = v_user_id)
  ) then
    raise exception using errcode = '42501', message = 'messaging unavailable';
  end if;

  if not private.consume_conversation_message_quota(v_user_id) then
    return query select null::uuid, null::uuid, null::timestamptz, true;
    return;
  end if;

  insert into public.conversations (listing_id, buyer_id, seller_id, listing_title_snapshot)
  values (p_listing_id, v_user_id, v_seller_id, v_listing_title)
  on conflict (listing_id, buyer_id) do nothing
  returning id into v_conversation_id;

  if v_conversation_id is null then
    select conversations.id into v_conversation_id
      from public.conversations as conversations
      where conversations.listing_id = p_listing_id
        and conversations.buyer_id = v_user_id
        and conversations.seller_id = v_seller_id;
  end if;

  if v_conversation_id is null then
    raise exception using errcode = '40001', message = 'conversation creation conflict';
  end if;

  insert into public.conversation_participants (conversation_id, user_id, participant_role)
  values
    (v_conversation_id, v_user_id, 'buyer'),
    (v_conversation_id, v_seller_id, 'seller')
  on conflict on constraint conversation_participants_pkey do nothing;

  select inserted.message_id, inserted.sent_at into v_message_id, v_sent_at
    from private.insert_conversation_message(v_conversation_id, v_user_id, pg_catalog.btrim(p_body), p_client_message_id) as inserted;

  return query select v_conversation_id, v_message_id, v_sent_at, false;
end;
$$;
