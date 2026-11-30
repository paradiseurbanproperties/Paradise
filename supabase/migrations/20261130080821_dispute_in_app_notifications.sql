-- Notices are separate from message notifications and contain no case details.
create table private.transaction_dispute_notifications (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  dispute_id uuid not null references private.transaction_disputes (id) on delete restrict,
  event_id bigint not null references private.transaction_dispute_events (id) on delete restrict,
  recipient_id uuid not null references auth.users (id) on delete cascade,
  event_code text not null check (event_code in ('opened', 'resolved', 'rejected')),
  created_at timestamptz not null default pg_catalog.statement_timestamp(),
  read_at timestamptz,
  unique (event_id, recipient_id)
);
create index transaction_dispute_notifications_inbox
  on private.transaction_dispute_notifications (recipient_id, created_at desc, id desc);
create index transaction_dispute_notifications_unread
  on private.transaction_dispute_notifications (recipient_id, created_at desc)
  where read_at is null;
alter table private.transaction_dispute_notifications enable row level security;
revoke all on private.transaction_dispute_notifications from public, anon, authenticated, service_role;

create function private.notify_transaction_dispute_participants()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_transaction public.transactions%rowtype;
begin
  select transactions.* into v_transaction
  from private.transaction_disputes as disputes
  join public.transactions as transactions on transactions.id = disputes.transaction_id
  where disputes.id = new.dispute_id;

  if new.action_code = 'opened' then
    insert into private.transaction_dispute_notifications (
      dispute_id, event_id, recipient_id, event_code
    ) values (
      new.dispute_id, new.id,
      case when new.actor_id = v_transaction.buyer_id
        then v_transaction.seller_id else v_transaction.buyer_id end,
      'opened'
    );
  elsif new.action_code in ('resolved', 'rejected') then
    insert into private.transaction_dispute_notifications (
      dispute_id, event_id, recipient_id, event_code
    ) values
      (new.dispute_id, new.id, v_transaction.buyer_id, new.action_code),
      (new.dispute_id, new.id, v_transaction.seller_id, new.action_code);
  end if;
  return new;
end;
$$;
revoke all on function private.notify_transaction_dispute_participants()
  from public, anon, authenticated, service_role;
create trigger transaction_dispute_event_notify
after insert on private.transaction_dispute_events
for each row execute function private.notify_transaction_dispute_participants();

create function public.get_my_dispute_notifications()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
    'notificationId', page.id,
    'disputeId', page.dispute_id,
    'eventCode', page.event_code,
    'itemTitle', page.item_title,
    'createdAt', page.created_at,
    'readAt', page.read_at
  ) order by page.created_at desc, page.id desc), '[]'::jsonb)
  from (
    select notices.id, notices.dispute_id, notices.event_code,
      notices.created_at, notices.read_at,
      coalesce(nullif(transactions.listing_snapshot ->> 'title', ''), 'Artículo sin título') as item_title
    from private.transaction_dispute_notifications as notices
    join private.transaction_disputes as disputes on disputes.id = notices.dispute_id
    join public.transactions as transactions on transactions.id = disputes.transaction_id
    where notices.recipient_id = (select auth.uid())
    order by notices.created_at desc, notices.id desc
    limit 100
  ) as page;
$$;
revoke all on function public.get_my_dispute_notifications()
  from public, anon, authenticated, service_role;
grant execute on function public.get_my_dispute_notifications() to authenticated;

create function public.get_my_unread_dispute_notification_count()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select pg_catalog.count(*)::integer
  from private.transaction_dispute_notifications as notices
  where notices.recipient_id = (select auth.uid()) and notices.read_at is null;
$$;
revoke all on function public.get_my_unread_dispute_notification_count()
  from public, anon, authenticated, service_role;
grant execute on function public.get_my_unread_dispute_notification_count() to authenticated;

create function public.mark_my_dispute_notification_read(p_notification_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
begin
  if v_actor is null or p_notification_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  update private.transaction_dispute_notifications
  set read_at = pg_catalog.statement_timestamp()
  where id = p_notification_id and recipient_id = v_actor and read_at is null;
  return found;
end;
$$;
revoke all on function public.mark_my_dispute_notification_read(uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.mark_my_dispute_notification_read(uuid) to authenticated;
