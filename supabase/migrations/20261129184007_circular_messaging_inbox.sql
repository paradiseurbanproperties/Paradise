-- Fase 09: paginated inbox DTO with preview and unread count under caller RLS.
-- Apply only to an isolated Paradise Circular database, never the legacy project.

create function public.list_my_conversations(p_limit integer default 50)
returns table (
  conversation_id uuid,
  listing_id uuid,
  listing_title text,
  other_user_id uuid,
  other_display_name text,
  other_username text,
  latest_message_id uuid,
  latest_message_preview text,
  latest_message_at timestamptz,
  unread_count bigint,
  is_archived boolean
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    conversations.id,
    conversations.listing_id,
    conversations.listing_title_snapshot,
    other_profile.id,
    other_profile.display_name,
    other_profile.username,
    latest_message.id,
    case
      when latest_message.id is null then null::text
      else pg_catalog.left(latest_message.body, 160)
    end,
    latest_message.created_at,
    (
      select pg_catalog.count(*)
      from public.messages as unread_messages
      where unread_messages.conversation_id = conversations.id
        and unread_messages.sender_id <> (select auth.uid())
        and (
          participant.last_read_message_at is null
          or (unread_messages.created_at, unread_messages.id) >
             (participant.last_read_message_at, participant.last_read_message_id)
        )
    ),
    participant.archived_at is not null
  from public.conversations as conversations
  join public.conversation_participants as participant
    on participant.conversation_id = conversations.id
   and participant.user_id = (select auth.uid())
  join public.profiles as other_profile
    on other_profile.id = case
      when conversations.buyer_id = (select auth.uid()) then conversations.seller_id
      else conversations.buyer_id
    end
  left join lateral (
    select messages.id, messages.body, messages.created_at
    from public.messages as messages
    where messages.conversation_id = conversations.id
    order by messages.created_at desc, messages.id desc
    limit 1
  ) as latest_message on true
  where (select auth.uid()) is not null
  order by conversations.last_message_at desc nulls last,
    conversations.created_at desc,
    conversations.id desc
  limit least(greatest(coalesce(p_limit, 50), 1), 100);
$$;

revoke all on function public.list_my_conversations(integer) from public, anon, authenticated, service_role;
grant execute on function public.list_my_conversations(integer) to authenticated;
