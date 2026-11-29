-- Fase 09: conversaciones privadas y mensajería transaccional.
-- Aplicar primero en un proyecto Supabase local/nuevo; nunca en el proyecto inmobiliario.

alter table public.listings
  add constraint listings_id_seller_id_unique unique (id, seller_id);

create table public.conversations (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  listing_id uuid not null,
  buyer_id uuid not null references public.profiles (id) on delete cascade,
  seller_id uuid not null,
  listing_title_snapshot text not null,
  last_message_at timestamptz,
  created_at timestamptz not null default pg_catalog.clock_timestamp(),
  updated_at timestamptz not null default pg_catalog.clock_timestamp(),
  constraint conversations_no_self_contact check (buyer_id <> seller_id),
  constraint conversations_title_snapshot_length check (
    pg_catalog.char_length(pg_catalog.btrim(listing_title_snapshot)) between 3 and 100
  ),
  constraint conversations_listing_seller_fk foreign key (listing_id, seller_id)
    references public.listings (id, seller_id) on delete cascade,
  constraint conversations_one_per_listing_buyer unique (listing_id, buyer_id)
);

create index conversations_buyer_inbox_idx
  on public.conversations (buyer_id, last_message_at desc nulls last, id desc);
create index conversations_seller_inbox_idx
  on public.conversations (seller_id, last_message_at desc nulls last, id desc);

create table public.conversation_participants (
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  participant_role text not null check (participant_role in ('buyer', 'seller')),
  last_read_message_id uuid,
  last_read_message_at timestamptz,
  archived_at timestamptz,
  created_at timestamptz not null default pg_catalog.clock_timestamp(),
  primary key (conversation_id, user_id),
  constraint conversation_participants_one_per_role unique (conversation_id, participant_role),
  constraint conversation_participants_read_cursor_pair check (
    (last_read_message_id is null) = (last_read_message_at is null)
  )
);

create index conversation_participants_user_idx
  on public.conversation_participants (user_id, conversation_id);

create table public.messages (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  conversation_id uuid not null,
  sender_id uuid not null,
  client_message_id uuid not null,
  body text not null,
  created_at timestamptz not null default pg_catalog.clock_timestamp(),
  constraint messages_nonempty_body check (
    pg_catalog.char_length(pg_catalog.btrim(body)) between 1 and 2000
    and body = pg_catalog.btrim(body)
  ),
  constraint messages_sender_idempotency_key unique (sender_id, client_message_id),
  constraint messages_participant_fk foreign key (conversation_id, sender_id)
    references public.conversation_participants (conversation_id, user_id) on delete cascade
);

create index messages_conversation_timeline_idx
  on public.messages (conversation_id, created_at, id);
create index messages_unread_by_sender_idx
  on public.messages (conversation_id, sender_id, created_at, id);

create table public.user_blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default pg_catalog.clock_timestamp(),
  primary key (blocker_id, blocked_id),
  constraint user_blocks_no_self_block check (blocker_id <> blocked_id)
);

create index user_blocks_blocked_by_idx on public.user_blocks (blocked_id, blocker_id);

create table public.conversation_reports (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  reported_user_id uuid not null references public.profiles (id) on delete cascade,
  reported_message_id uuid references public.messages (id) on delete set null,
  reason_code text not null check (reason_code in (
    'spam', 'harassment', 'scam', 'unsafe_item', 'privacy', 'other'
  )),
  details text not null default '',
  status text not null default 'open' check (status in ('open', 'reviewed', 'action_taken', 'dismissed')),
  created_at timestamptz not null default pg_catalog.clock_timestamp(),
  constraint conversation_reports_other_user check (reporter_id <> reported_user_id),
  constraint conversation_reports_details_length check (pg_catalog.char_length(details) <= 1000),
  constraint conversation_reports_other_details check (
    reason_code <> 'other' or pg_catalog.char_length(pg_catalog.btrim(details)) between 20 and 1000
  )
);

create index conversation_reports_reporter_created_idx
  on public.conversation_reports (reporter_id, created_at desc);
create index conversation_reports_open_queue_idx
  on public.conversation_reports (created_at, id)
  where status = 'open';
create unique index conversation_reports_one_open_per_pair_idx
  on public.conversation_reports (conversation_id, reporter_id, reported_user_id)
  where status = 'open';

create table private.message_send_limits (
  user_id uuid primary key references auth.users (id) on delete cascade,
  window_started_at timestamptz not null,
  message_count smallint not null check (message_count between 1 and 21),
  rejected_attempts smallint not null default 0 check (rejected_attempts between 0 and 32767)
);

alter table private.message_send_limits enable row level security;
revoke all on table private.message_send_limits from public, anon, authenticated, service_role;

create table private.conversation_audit_events (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  conversation_id uuid references public.conversations (id) on delete set null,
  actor_id uuid references auth.users (id) on delete set null,
  target_user_id uuid references auth.users (id) on delete set null,
  message_id uuid references public.messages (id) on delete set null,
  event_code text not null check (event_code in ('blocked', 'unblocked', 'reported')),
  created_at timestamptz not null default pg_catalog.clock_timestamp()
);

create index conversation_audit_events_conversation_idx
  on private.conversation_audit_events (conversation_id, created_at desc);
alter table private.conversation_audit_events enable row level security;
revoke all on table private.conversation_audit_events from public, anon, authenticated, service_role;

create function private.can_current_user_access_conversation(p_conversation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_conversation_id is not null
    and exists (
      select 1
      from public.conversation_participants as participants
      where participants.conversation_id = p_conversation_id
        and participants.user_id = (select auth.uid())
    )
    and exists (
      select 1
      from private.account_controls as controls
      where controls.user_id = (select auth.uid())
        and controls.account_status = 'active'
    );
$$;

revoke all on function private.can_current_user_access_conversation(uuid) from public, anon, authenticated, service_role;

create function private.can_current_user_join_conversation_topic()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when (select realtime.topic()) ~ '^conversation:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then private.can_current_user_access_conversation(
      (pg_catalog.split_part((select realtime.topic()), ':', 2))::uuid
    )
    else false
  end;
$$;

revoke all on function private.can_current_user_join_conversation_topic() from public, anon, authenticated, service_role;

create function public.can_current_user_access_conversation(p_conversation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.can_current_user_access_conversation(p_conversation_id);
$$;

revoke all on function public.can_current_user_access_conversation(uuid) from public, anon, authenticated, service_role;
grant execute on function public.can_current_user_access_conversation(uuid) to authenticated;

create function public.can_current_user_join_conversation_topic()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.can_current_user_join_conversation_topic();
$$;

revoke all on function public.can_current_user_join_conversation_topic() from public, anon, authenticated, service_role;
grant execute on function public.can_current_user_join_conversation_topic() to authenticated;

create function private.consume_conversation_message_quota(p_user_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := pg_catalog.clock_timestamp();
  v_message_count smallint;
begin
  insert into private.message_send_limits as current_window (
    user_id, window_started_at, message_count, rejected_attempts
  ) values (p_user_id, v_now, 1, 0)
  on conflict (user_id) do update
    set window_started_at = case
          when current_window.window_started_at <= v_now - interval '60 seconds' then v_now
          else current_window.window_started_at
        end,
        message_count = case
          when current_window.window_started_at <= v_now - interval '60 seconds' then 1
          else least(current_window.message_count + 1, 21)
        end,
        rejected_attempts = case
          when current_window.window_started_at <= v_now - interval '60 seconds' then 0
          else current_window.rejected_attempts
        end
  returning message_count into v_message_count;

  if v_message_count > 20 then
    update private.message_send_limits as current_window
      set rejected_attempts = least(current_window.rejected_attempts + 1, 32767)
      where current_window.user_id = p_user_id;
    return false;
  end if;

  return true;
end;
$$;

revoke all on function private.consume_conversation_message_quota(uuid) from public, anon, authenticated, service_role;

create function private.insert_conversation_message(
  p_conversation_id uuid,
  p_sender_id uuid,
  p_body text,
  p_client_message_id uuid
)
returns table (message_id uuid, sent_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_message_id uuid;
  v_created_at timestamptz;
  v_existing_conversation_id uuid;
begin
  insert into public.messages (conversation_id, sender_id, client_message_id, body)
  values (p_conversation_id, p_sender_id, p_client_message_id, p_body)
  on conflict (sender_id, client_message_id) do nothing
  returning id, created_at into v_message_id, v_created_at;

  if v_message_id is null then
    select messages.id, messages.created_at, messages.conversation_id
      into v_message_id, v_created_at, v_existing_conversation_id
      from public.messages as messages
      where messages.sender_id = p_sender_id
        and messages.client_message_id = p_client_message_id;
    if v_existing_conversation_id is distinct from p_conversation_id then
      raise exception using errcode = '23505', message = 'idempotency key already used';
    end if;
    return query select v_message_id, v_created_at;
    return;
  end if;

  update public.conversations as conversations
    set last_message_at = greatest(coalesce(conversations.last_message_at, v_created_at), v_created_at),
        updated_at = pg_catalog.clock_timestamp()
    where conversations.id = p_conversation_id;

  update public.conversation_participants as participants
    set last_read_message_id = v_message_id,
        last_read_message_at = v_created_at
    where participants.conversation_id = p_conversation_id
      and participants.user_id = p_sender_id
      and (
        participants.last_read_message_at is null
        or (participants.last_read_message_at, participants.last_read_message_id) < (v_created_at, v_message_id)
      );

  update public.conversation_participants as participants
    set archived_at = null
    where participants.conversation_id = p_conversation_id
      and participants.user_id <> p_sender_id;

  return query select v_message_id, v_created_at;
end;
$$;

revoke all on function private.insert_conversation_message(uuid, uuid, text, uuid) from public, anon, authenticated, service_role;

create function public.start_listing_conversation(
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
  on conflict (conversation_id, user_id) do nothing;

  select inserted.message_id, inserted.sent_at into v_message_id, v_sent_at
    from private.insert_conversation_message(v_conversation_id, v_user_id, pg_catalog.btrim(p_body), p_client_message_id) as inserted;

  return query select v_conversation_id, v_message_id, v_sent_at, false;
end;
$$;

revoke all on function public.start_listing_conversation(uuid, text, uuid) from public, anon, authenticated, service_role;
grant execute on function public.start_listing_conversation(uuid, text, uuid) to authenticated;

create function public.send_conversation_message(
  p_conversation_id uuid,
  p_body text,
  p_client_message_id uuid
)
returns table (message_id uuid, sent_at timestamptz, rate_limited boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_other_user_id uuid;
  v_message_id uuid;
  v_sent_at timestamptz;
begin
  if v_user_id is null then
    raise exception using errcode = '28000', message = 'authentication required';
  end if;
  if p_conversation_id is null or p_client_message_id is null
     or p_body is null or pg_catalog.char_length(pg_catalog.btrim(p_body)) not between 1 and 2000
     or p_body <> pg_catalog.btrim(p_body) then
    raise exception using errcode = '22023', message = 'invalid message';
  end if;
  if not private.can_current_user_access_conversation(p_conversation_id)
     or not private.user_is_eligible_to_publish(v_user_id) then
    raise exception using errcode = '42501', message = 'conversation unavailable';
  end if;

  select participants.user_id into v_other_user_id
    from public.conversation_participants as participants
    where participants.conversation_id = p_conversation_id
      and participants.user_id <> v_user_id;
  if v_other_user_id is null then
    raise exception using errcode = '42501', message = 'conversation unavailable';
  end if;

  select messages.id, messages.created_at into v_message_id, v_sent_at
    from public.messages as messages
    where messages.sender_id = v_user_id
      and messages.client_message_id = p_client_message_id;
  if found then
    if not exists (
      select 1 from public.messages as messages
      where messages.id = v_message_id
        and messages.conversation_id = p_conversation_id
    ) then
      raise exception using errcode = '23505', message = 'idempotency key already used';
    end if;
    return query select v_message_id, v_sent_at, false;
    return;
  end if;

  if exists (
    select 1 from public.user_blocks as blocks
    where (blocks.blocker_id = v_user_id and blocks.blocked_id = v_other_user_id)
       or (blocks.blocker_id = v_other_user_id and blocks.blocked_id = v_user_id)
  ) then
    raise exception using errcode = '42501', message = 'messaging unavailable';
  end if;

  if not private.consume_conversation_message_quota(v_user_id) then
    return query select null::uuid, null::timestamptz, true;
    return;
  end if;

  select inserted.message_id, inserted.sent_at into v_message_id, v_sent_at
    from private.insert_conversation_message(p_conversation_id, v_user_id, pg_catalog.btrim(p_body), p_client_message_id) as inserted;
  return query select v_message_id, v_sent_at, false;
end;
$$;

revoke all on function public.send_conversation_message(uuid, text, uuid) from public, anon, authenticated, service_role;
grant execute on function public.send_conversation_message(uuid, text, uuid) to authenticated;

create function public.mark_conversation_read(p_conversation_id uuid, p_message_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_message_at timestamptz;
begin
  if v_user_id is null then
    raise exception using errcode = '28000', message = 'authentication required';
  end if;
  if not private.can_current_user_access_conversation(p_conversation_id) then
    raise exception using errcode = '42501', message = 'conversation unavailable';
  end if;

  select messages.created_at into v_message_at
    from public.messages as messages
    where messages.id = p_message_id and messages.conversation_id = p_conversation_id;
  if not found then return false; end if;

  update public.conversation_participants as participants
    set last_read_message_id = p_message_id,
        last_read_message_at = v_message_at
    where participants.conversation_id = p_conversation_id
      and participants.user_id = v_user_id
      and (
        participants.last_read_message_at is null
        or (participants.last_read_message_at, participants.last_read_message_id) < (v_message_at, p_message_id)
      );
  return true;
end;
$$;

revoke all on function public.mark_conversation_read(uuid, uuid) from public, anon, authenticated, service_role;
grant execute on function public.mark_conversation_read(uuid, uuid) to authenticated;

create function public.set_conversation_archived(p_conversation_id uuid, p_archived boolean)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
begin
  if v_user_id is null then
    raise exception using errcode = '28000', message = 'authentication required';
  end if;
  if p_archived is null or not private.can_current_user_access_conversation(p_conversation_id) then
    raise exception using errcode = '42501', message = 'conversation unavailable';
  end if;

  update public.conversation_participants as participants
    set archived_at = case when p_archived then pg_catalog.clock_timestamp() else null end
    where participants.conversation_id = p_conversation_id
      and participants.user_id = v_user_id;
  return found;
end;
$$;

revoke all on function public.set_conversation_archived(uuid, boolean) from public, anon, authenticated, service_role;
grant execute on function public.set_conversation_archived(uuid, boolean) to authenticated;

create function public.set_conversation_blocked(p_conversation_id uuid, p_blocked boolean)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_other_user_id uuid;
  v_changed boolean := false;
  v_rows integer := 0;
begin
  if v_user_id is null then
    raise exception using errcode = '28000', message = 'authentication required';
  end if;
  if p_blocked is null or not private.can_current_user_access_conversation(p_conversation_id) then
    raise exception using errcode = '42501', message = 'conversation unavailable';
  end if;

  select participants.user_id into v_other_user_id
    from public.conversation_participants as participants
    where participants.conversation_id = p_conversation_id
      and participants.user_id <> v_user_id;
  if v_other_user_id is null then
    raise exception using errcode = '42501', message = 'conversation unavailable';
  end if;

  if p_blocked then
    insert into public.user_blocks (blocker_id, blocked_id)
    values (v_user_id, v_other_user_id)
    on conflict (blocker_id, blocked_id) do nothing;
    get diagnostics v_rows = row_count;
    v_changed := v_rows > 0;
    if v_changed then
      insert into private.conversation_audit_events (conversation_id, actor_id, target_user_id, event_code)
      values (p_conversation_id, v_user_id, v_other_user_id, 'blocked');
    end if;
  else
    delete from public.user_blocks as blocks
      where blocks.blocker_id = v_user_id and blocks.blocked_id = v_other_user_id;
    get diagnostics v_rows = row_count;
    v_changed := v_rows > 0;
    if v_changed then
      insert into private.conversation_audit_events (conversation_id, actor_id, target_user_id, event_code)
      values (p_conversation_id, v_user_id, v_other_user_id, 'unblocked');
    end if;
  end if;

  return true;
end;
$$;

revoke all on function public.set_conversation_blocked(uuid, boolean) from public, anon, authenticated, service_role;
grant execute on function public.set_conversation_blocked(uuid, boolean) to authenticated;

create function public.report_conversation_user(
  p_conversation_id uuid,
  p_reason_code text,
  p_details text default '',
  p_message_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_other_user_id uuid;
  v_message_sender_id uuid;
  v_report_id uuid;
  v_details text := coalesce(nullif(pg_catalog.btrim(p_details), ''), '');
begin
  if v_user_id is null then
    raise exception using errcode = '28000', message = 'authentication required';
  end if;
  if not private.can_current_user_access_conversation(p_conversation_id) then
    raise exception using errcode = '42501', message = 'conversation unavailable';
  end if;
  if p_reason_code is null or p_reason_code not in ('spam', 'harassment', 'scam', 'unsafe_item', 'privacy', 'other')
     or pg_catalog.char_length(v_details) > 1000
     or (p_reason_code = 'other' and pg_catalog.char_length(v_details) not between 20 and 1000) then
    raise exception using errcode = '22023', message = 'invalid report';
  end if;

  select participants.user_id into v_other_user_id
    from public.conversation_participants as participants
    where participants.conversation_id = p_conversation_id
      and participants.user_id <> v_user_id;
  if v_other_user_id is null then
    raise exception using errcode = '42501', message = 'conversation unavailable';
  end if;

  if p_message_id is not null then
    select messages.sender_id into v_message_sender_id
      from public.messages as messages
      where messages.id = p_message_id and messages.conversation_id = p_conversation_id;
    if not found or v_message_sender_id <> v_other_user_id then
      raise exception using errcode = '22023', message = 'invalid report evidence';
    end if;
  end if;

  insert into public.conversation_reports (
    conversation_id, reporter_id, reported_user_id, reported_message_id, reason_code, details
  ) values (
    p_conversation_id, v_user_id, v_other_user_id, p_message_id, p_reason_code, v_details
  ) on conflict (conversation_id, reporter_id, reported_user_id) where status = 'open'
    do nothing
  returning id into v_report_id;

  if v_report_id is null then
    select reports.id into v_report_id
      from public.conversation_reports as reports
      where reports.conversation_id = p_conversation_id
        and reports.reporter_id = v_user_id
        and reports.reported_user_id = v_other_user_id
        and reports.status = 'open';
  else
    insert into private.conversation_audit_events (
      conversation_id, actor_id, target_user_id, message_id, event_code
    ) values (
      p_conversation_id, v_user_id, v_other_user_id, p_message_id, 'reported'
    );
  end if;

  return v_report_id;
end;
$$;

revoke all on function public.report_conversation_user(uuid, text, text, uuid) from public, anon, authenticated, service_role;
grant execute on function public.report_conversation_user(uuid, text, text, uuid) to authenticated;

alter table public.conversations enable row level security;
alter table public.conversation_participants enable row level security;
alter table public.messages enable row level security;
alter table public.user_blocks enable row level security;
alter table public.conversation_reports enable row level security;

create policy "Participants read their active conversations"
  on public.conversations for select to authenticated
  using ((select public.can_current_user_access_conversation(id)));

create policy "Participants read their own membership"
  on public.conversation_participants for select to authenticated
  using (
    user_id = (select auth.uid())
    and (select public.can_current_user_access_conversation(conversation_id))
  );

create policy "Participants read messages in their active conversations"
  on public.messages for select to authenticated
  using ((select public.can_current_user_access_conversation(conversation_id)));

create policy "Users read blocks they created"
  on public.user_blocks for select to authenticated
  using (blocker_id = (select auth.uid()));

create policy "Reporters read their conversation reports"
  on public.conversation_reports for select to authenticated
  using (reporter_id = (select auth.uid()));

revoke all on table public.conversations, public.conversation_participants, public.messages,
  public.user_blocks, public.conversation_reports from public, anon, authenticated, service_role;
grant select on table public.conversations, public.conversation_participants, public.messages,
  public.user_blocks, public.conversation_reports to authenticated;

create policy "Conversation participants may join private realtime topics"
  on realtime.messages for select to authenticated
  using ((select public.can_current_user_join_conversation_topic()));

alter publication supabase_realtime add table public.messages;
