-- Fase 09: avisos privados y persistentes generados por mensajes.
-- Aplicar únicamente a la pila local o al futuro proyecto Paradise Circular aislado.

create table public.notifications (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  actor_id uuid not null references public.profiles (id) on delete cascade,
  notification_type text not null check (notification_type in ('message_received')),
  message_id uuid not null unique references public.messages (id) on delete cascade,
  created_at timestamptz not null default pg_catalog.clock_timestamp(),
  read_at timestamptz,
  constraint notifications_no_self_notification check (user_id <> actor_id)
);

create index notifications_user_timeline_idx
  on public.notifications (user_id, created_at desc, id desc);
create index notifications_user_unread_idx
  on public.notifications (user_id, created_at desc, id desc)
  where read_at is null;

alter table public.notifications enable row level security;
revoke all on table public.notifications from public, anon, authenticated, service_role;
grant select on table public.notifications to authenticated;

create policy "Users read their own notifications"
  on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));

create function private.create_message_notification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_recipient_id uuid;
begin
  select participants.user_id
    into v_recipient_id
    from public.conversation_participants as participants
    where participants.conversation_id = new.conversation_id
      and participants.user_id <> new.sender_id
    limit 1;

  if v_recipient_id is null then
    raise exception using errcode = '23503', message = 'message recipient unavailable';
  end if;

  insert into public.notifications (user_id, actor_id, notification_type, message_id)
  values (v_recipient_id, new.sender_id, 'message_received', new.id)
  on conflict (message_id) do nothing;

  return new;
end;
$$;

revoke all on function private.create_message_notification() from public, anon, authenticated, service_role;

create trigger messages_create_recipient_notification
  after insert on public.messages
  for each row execute function private.create_message_notification();

create function public.list_my_notifications(p_limit integer default 50)
returns table (
  notification_id uuid,
  notification_type text,
  conversation_id uuid,
  actor_display_name text,
  listing_title text,
  created_at timestamptz,
  read_at timestamptz
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    notifications.id,
    notifications.notification_type,
    messages.conversation_id,
    actor.display_name,
    conversations.listing_title_snapshot,
    notifications.created_at,
    notifications.read_at
  from public.notifications as notifications
  join public.messages as messages on messages.id = notifications.message_id
  join public.conversations as conversations on conversations.id = messages.conversation_id
  join public.profiles as actor on actor.id = notifications.actor_id
  where notifications.user_id = (select auth.uid())
  order by notifications.created_at desc, notifications.id desc
  limit least(greatest(coalesce(p_limit, 50), 1), 100);
$$;

revoke all on function public.list_my_notifications(integer) from public, anon, authenticated, service_role;
grant execute on function public.list_my_notifications(integer) to authenticated;

create function public.mark_notifications_read(p_notification_ids uuid[])
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_updated integer;
begin
  if v_user_id is null then
    raise exception using errcode = '28000', message = 'authentication required';
  end if;
  if p_notification_ids is null
     or pg_catalog.cardinality(p_notification_ids) not between 1 and 100
     or pg_catalog.array_position(p_notification_ids, null::uuid) is not null then
    raise exception using errcode = '22023', message = 'invalid notification ids';
  end if;

  update public.notifications as notifications
    set read_at = pg_catalog.clock_timestamp()
    where notifications.user_id = v_user_id
      and notifications.id = any (p_notification_ids)
      and notifications.read_at is null;
  get diagnostics v_updated = row_count;
  return v_updated;
end;
$$;

revoke all on function public.mark_notifications_read(uuid[]) from public, anon, authenticated, service_role;
grant execute on function public.mark_notifications_read(uuid[]) to authenticated;

create function private.can_current_user_join_notification_topic()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when (select realtime.topic()) ~ '^notifications:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then pg_catalog.split_part((select realtime.topic()), ':', 2) = (select auth.uid())::text
    else false
  end;
$$;

revoke all on function private.can_current_user_join_notification_topic() from public, anon, authenticated, service_role;

create function public.can_current_user_join_notification_topic()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.can_current_user_join_notification_topic();
$$;

revoke all on function public.can_current_user_join_notification_topic() from public, anon, authenticated, service_role;
grant execute on function public.can_current_user_join_notification_topic() to authenticated;

create policy "Users may join their private notification topic"
  on realtime.messages for select to authenticated
  using ((select public.can_current_user_join_notification_topic()));

alter publication supabase_realtime add table public.notifications;
