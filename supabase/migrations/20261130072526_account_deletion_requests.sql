-- An account owner can request or cancel deletion. No automatic deletion occurs.
create table private.account_deletion_requests (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  status text not null default 'pending' check (status in ('pending', 'cancelled', 'completed', 'rejected')),
  requested_at timestamptz not null default pg_catalog.statement_timestamp(),
  resolved_at timestamptz,
  constraint deletion_request_resolution_shape check (
    (status = 'pending' and resolved_at is null)
    or (status <> 'pending' and resolved_at is not null)
  )
);
create unique index account_deletion_one_pending_per_user
  on private.account_deletion_requests (user_id) where status = 'pending';
create index account_deletion_by_user_date
  on private.account_deletion_requests (user_id, requested_at desc, id desc);

create table private.account_deletion_events (
  id bigint generated always as identity primary key,
  request_id uuid not null references private.account_deletion_requests (id) on delete restrict,
  actor_id uuid references auth.users (id) on delete set null,
  action_code text not null check (action_code in ('requested', 'cancelled')),
  created_at timestamptz not null default pg_catalog.statement_timestamp()
);
create index account_deletion_events_timeline
  on private.account_deletion_events (request_id, created_at, id);

alter table private.account_deletion_requests enable row level security;
alter table private.account_deletion_events enable row level security;
revoke all on private.account_deletion_requests, private.account_deletion_events from public, anon, authenticated, service_role;
revoke all on sequence private.account_deletion_events_id_seq from public, anon, authenticated, service_role;

create function private.prevent_account_deletion_event_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'Account deletion event history is immutable' using errcode = '42501';
end;
$$;
revoke all on function private.prevent_account_deletion_event_mutation() from public, anon, authenticated, service_role;
create trigger account_deletion_events_immutable
before update or delete on private.account_deletion_events
for each row execute function private.prevent_account_deletion_event_mutation();

create function public.get_my_account_deletion_request()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select pg_catalog.jsonb_build_object(
    'requestId', requests.id,
    'status', requests.status,
    'requestedAt', requests.requested_at,
    'resolvedAt', requests.resolved_at
  )
  from private.account_deletion_requests as requests
  where requests.user_id = (select auth.uid())
  order by requests.requested_at desc, requests.id desc
  limit 1;
$$;
revoke all on function public.get_my_account_deletion_request() from public, anon, authenticated, service_role;
grant execute on function public.get_my_account_deletion_request() to authenticated;

create function public.request_account_deletion()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_request private.account_deletion_requests%rowtype;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  perform 1 from public.profiles as profiles where profiles.id = v_user_id for update;
  if not found then
    raise exception 'Account unavailable' using errcode = '42501';
  end if;
  select requests.* into v_request
  from private.account_deletion_requests as requests
  where requests.user_id = v_user_id and requests.status = 'pending'
  for update;
  if not found then
    insert into private.account_deletion_requests (user_id)
    values (v_user_id) returning * into v_request;
    insert into private.account_deletion_events (request_id, actor_id, action_code)
    values (v_request.id, v_user_id, 'requested');
  end if;
  return pg_catalog.jsonb_build_object('requestId', v_request.id, 'status', v_request.status,
    'requestedAt', v_request.requested_at, 'resolvedAt', v_request.resolved_at);
end;
$$;
revoke all on function public.request_account_deletion() from public, anon, authenticated, service_role;
grant execute on function public.request_account_deletion() to authenticated;

create function public.cancel_account_deletion_request()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_request private.account_deletion_requests%rowtype;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  select requests.* into v_request
  from private.account_deletion_requests as requests
  where requests.user_id = v_user_id and requests.status = 'pending'
  for update;
  if not found then return null; end if;
  update private.account_deletion_requests as requests
  set status = 'cancelled', resolved_at = pg_catalog.statement_timestamp()
  where requests.id = v_request.id
  returning * into v_request;
  insert into private.account_deletion_events (request_id, actor_id, action_code)
  values (v_request.id, v_user_id, 'cancelled');
  return pg_catalog.jsonb_build_object('requestId', v_request.id, 'status', v_request.status,
    'requestedAt', v_request.requested_at, 'resolvedAt', v_request.resolved_at);
end;
$$;
revoke all on function public.cancel_account_deletion_request() from public, anon, authenticated, service_role;
grant execute on function public.cancel_account_deletion_request() to authenticated;
