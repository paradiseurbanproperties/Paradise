-- Process a user's explicit account-closure request without deleting profile
-- rows referenced by financial, review, and audit history. Auth is soft-deleted
-- by a server-only admin API after this transaction commits.

alter table private.account_deletion_requests
  drop constraint account_deletion_requests_status_check,
  add constraint account_deletion_requests_status_check
    check (status in ('pending', 'processing', 'cancelled', 'completed', 'rejected')),
  drop constraint deletion_request_resolution_shape,
  add constraint deletion_request_resolution_shape check (
    (status in ('pending', 'processing') and resolved_at is null)
    or (status not in ('pending', 'processing') and resolved_at is not null)
  );

drop index private.account_deletion_one_pending_per_user;
create unique index account_deletion_one_open_per_user
  on private.account_deletion_requests (user_id)
  where status in ('pending', 'processing');

alter table private.account_deletion_events
  drop constraint account_deletion_events_action_code_check,
  add constraint account_deletion_events_action_code_check
    check (action_code in ('requested', 'cancelled', 'processing_started', 'completed', 'rejected'));

create table private.account_closure_assets (
  request_id uuid not null references private.account_deletion_requests (id) on delete restrict,
  bucket_id text not null check (bucket_id in ('avatars', 'listing-images', 'identity-documents')),
  object_path text not null,
  deleted_at timestamptz,
  primary key (request_id, bucket_id, object_path)
);
alter table private.account_closure_assets enable row level security;
revoke all on private.account_closure_assets from public, anon, authenticated, service_role;

create or replace function public.cancel_account_deletion_request()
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

create function public.begin_my_account_closure(p_confirmation text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_request private.account_deletion_requests%rowtype;
  v_account_status text;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_confirmation is distinct from 'CERRAR' then
    raise exception 'Explicit confirmation required' using errcode = '22023';
  end if;

  perform 1 from public.profiles as profiles where profiles.id = v_user_id for update;
  if not found then raise exception 'Account unavailable' using errcode = '42501'; end if;
  select controls.account_status into v_account_status
  from private.account_controls as controls
  where controls.user_id = v_user_id for update;
  if not found then raise exception 'Account unavailable' using errcode = '42501'; end if;

  if exists (select 1 from public.user_roles as roles where roles.user_id = v_user_id and roles.role = 'admin')
    or exists (select 1 from private.admin_permission_grants as grants where grants.user_id = v_user_id) then
    raise exception 'Administrative accounts require staff transfer before closure' using errcode = '42501';
  end if;

  select requests.* into v_request
  from private.account_deletion_requests as requests
  where requests.user_id = v_user_id and requests.status in ('pending', 'processing')
  order by requests.requested_at desc, requests.id desc
  limit 1 for update;
  if not found then raise exception 'Pending deletion request required' using errcode = '42501'; end if;

  if v_request.status = 'processing' then
    return pg_catalog.jsonb_build_object('requestId', v_request.id, 'userId', v_user_id, 'status', v_request.status);
  end if;
  if v_account_status = 'closed' then
    raise exception 'Account already closed' using errcode = '55000';
  end if;

  if exists (
    select 1 from public.transactions as transactions
    where (transactions.buyer_id = v_user_id or transactions.seller_id = v_user_id)
      and transactions.status in ('pending_payment', 'paid', 'awaiting_delivery', 'delivered')
  ) or exists (
    select 1 from private.transaction_disputes as disputes
    join public.transactions as transactions on transactions.id = disputes.transaction_id
    where disputes.status = 'open'
      and (transactions.buyer_id = v_user_id or transactions.seller_id = v_user_id)
  ) then
    raise exception 'Resolve active transactions and disputes before account closure' using errcode = '55000';
  end if;
  if exists (
    select 1 from public.offers as offers
    join public.conversation_participants as participants
      on participants.conversation_id = offers.conversation_id
    where participants.user_id = v_user_id and offers.status = 'pending'
  ) then
    raise exception 'Resolve pending offers before account closure' using errcode = '55000';
  end if;

  insert into private.account_closure_assets (request_id, bucket_id, object_path)
  select v_request.id, 'avatars', profiles.avatar_path
  from public.profiles as profiles
  where profiles.id = v_user_id and profiles.avatar_path is not null
  on conflict do nothing;
  insert into private.account_closure_assets (request_id, bucket_id, object_path)
  select v_request.id, 'listing-images', images.storage_path
  from public.listings as listings
  join public.listing_images as images on images.listing_id = listings.id
  where listings.seller_id = v_user_id
  on conflict do nothing;
  insert into private.account_closure_assets (request_id, bucket_id, object_path)
  select v_request.id, 'identity-documents', documents.object_path
  from public.verification_documents as documents
  where documents.user_id = v_user_id
  on conflict do nothing;

  perform pg_catalog.set_config('app.listing_status_reason', 'internal_transition', true);
  update public.listings as listings set status = 'archived'
  where listings.seller_id = v_user_id and listings.status not in ('sold', 'archived');

  update public.messages as messages
  set body = '[Mensaje eliminado por solicitud de cierre de cuenta]'
  where messages.sender_id = v_user_id
    and messages.body <> '[Mensaje eliminado por solicitud de cierre de cuenta]';
  update public.verification_requests as requests
  set status = 'revoked', reviewed_at = pg_catalog.statement_timestamp(), closed_at = pg_catalog.statement_timestamp()
  where requests.user_id = v_user_id and requests.status <> 'revoked';
  update public.profiles as profiles
  set username = 'cerrada_' || pg_catalog.substr(v_user_id::text, 1, 20),
      display_name = 'Cuenta cerrada', bio = '', avatar_path = null, municipality = null
  where profiles.id = v_user_id;
  update private.account_controls as controls
  set account_status = 'closed'
  where controls.user_id = v_user_id;
  delete from public.favorites as favorites where favorites.user_id = v_user_id;
  delete from public.user_blocks as blocks where blocks.blocker_id = v_user_id or blocks.blocked_id = v_user_id;
  delete from public.notifications as notifications where notifications.user_id = v_user_id or notifications.actor_id = v_user_id;
  delete from public.user_preferences as preferences where preferences.user_id = v_user_id;
  update private.account_deletion_requests as requests set status = 'processing'
  where requests.id = v_request.id returning * into v_request;
  insert into private.account_deletion_events (request_id, actor_id, action_code)
  values (v_request.id, v_user_id, 'processing_started');

  return pg_catalog.jsonb_build_object('requestId', v_request.id, 'userId', v_user_id, 'status', v_request.status);
end;
$$;
revoke all on function public.begin_my_account_closure(text) from public, anon, authenticated, service_role;
grant execute on function public.begin_my_account_closure(text) to authenticated;

create or replace function public.admin_list_account_deletion_requests(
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
  v_result jsonb;
begin
  if not private.current_user_has_active_aal2_admin_permission('accounts') then
    raise exception 'Account administration required' using errcode = '42501';
  end if;
  if p_limit is null or p_limit not between 1 and 50
    or p_offset is null or p_offset not between 0 and 5000 then
    raise exception 'Invalid page' using errcode = '22023';
  end if;

  with page as (
    select requests.id, requests.requested_at, requests.status, profiles.username, profiles.display_name
    from private.account_deletion_requests as requests
    join public.profiles as profiles on profiles.id = requests.user_id
    where requests.status in ('pending', 'processing')
    order by requests.requested_at, requests.id
    limit p_limit offset p_offset
  )
  select pg_catalog.jsonb_build_object(
    'total', (select pg_catalog.count(*)::text from private.account_deletion_requests where status in ('pending', 'processing')),
    'items', coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
      'requestId', page.id,
      'requestedAt', page.requested_at,
      'status', page.status,
      'username', page.username,
      'displayName', page.display_name
    ) order by page.requested_at, page.id) from page), '[]'::jsonb)
  ) into v_result;
  return v_result;
end;
$$;
revoke all on function public.admin_list_account_deletion_requests(smallint, integer) from public, anon, authenticated, service_role;
grant execute on function public.admin_list_account_deletion_requests(smallint, integer) to authenticated;

create function public.get_my_account_closure_assets(p_request_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
    'bucket', assets.bucket_id,
    'path', assets.object_path
  ) order by assets.bucket_id, assets.object_path), '[]'::jsonb)
  from private.account_closure_assets as assets
  join private.account_deletion_requests as requests on requests.id = assets.request_id
  where requests.id = p_request_id and requests.user_id = (select auth.uid())
    and requests.status = 'processing';
$$;
revoke all on function public.get_my_account_closure_assets(uuid) from public, anon, authenticated, service_role;
grant execute on function public.get_my_account_closure_assets(uuid) to authenticated;

create function public.admin_get_account_closure_subject(p_request_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
begin
  if not private.current_user_has_active_aal2_admin_permission('accounts') then
    raise exception 'Account administration required' using errcode = '42501';
  end if;
  select requests.user_id into v_user_id
  from private.account_deletion_requests as requests
  where requests.id = p_request_id and requests.status = 'processing';
  if not found or v_user_id is null then raise exception 'Processing request unavailable' using errcode = '42501'; end if;
  if v_user_id = (select auth.uid()) then raise exception 'Self-review is not allowed' using errcode = '42501'; end if;
  return pg_catalog.jsonb_build_object('userId', v_user_id);
end;
$$;
revoke all on function public.admin_get_account_closure_subject(uuid) from public, anon, authenticated, service_role;
grant execute on function public.admin_get_account_closure_subject(uuid) to authenticated;

create function public.service_get_account_closure_assets(p_request_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
    'bucket', assets.bucket_id,
    'path', assets.object_path
  ) order by assets.bucket_id, assets.object_path), '[]'::jsonb)
  from private.account_closure_assets as assets
  where assets.request_id = p_request_id;
$$;
revoke all on function public.service_get_account_closure_assets(uuid) from public, anon, authenticated, service_role;
grant execute on function public.service_get_account_closure_assets(uuid) to service_role;

create function public.service_mark_account_closure_assets_deleted(p_request_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  update private.account_closure_assets as assets
  set deleted_at = coalesce(assets.deleted_at, pg_catalog.statement_timestamp())
  where assets.request_id = p_request_id;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;
revoke all on function public.service_mark_account_closure_assets_deleted(uuid) from public, anon, authenticated, service_role;
grant execute on function public.service_mark_account_closure_assets_deleted(uuid) to service_role;

create function public.service_complete_account_closure(p_request_id uuid, p_user_id uuid, p_actor_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_request private.account_deletion_requests%rowtype;
begin
  select requests.* into v_request
  from private.account_deletion_requests as requests
  where requests.id = p_request_id and requests.user_id = p_user_id
    and requests.status = 'processing'
  for update;
  if not found then
    select requests.* into v_request
    from private.account_deletion_requests as requests
    where requests.id = p_request_id and requests.user_id = p_user_id
      and requests.status = 'completed';
    if found then return pg_catalog.jsonb_build_object('requestId', p_request_id, 'status', 'completed', 'idempotent', true); end if;
    raise exception 'Processing request unavailable' using errcode = '42501';
  end if;
  if not exists (select 1 from private.account_controls as controls where controls.user_id = p_user_id and controls.account_status = 'closed')
    or exists (select 1 from private.account_closure_assets as assets where assets.request_id = p_request_id and assets.deleted_at is null) then
    raise exception 'Account cleanup is incomplete' using errcode = '55000';
  end if;
  delete from public.verification_documents as documents where documents.user_id = p_user_id;
  delete from public.listing_images as images using public.listings as listings
    where listings.id = images.listing_id and listings.seller_id = p_user_id;
  update private.account_deletion_requests as requests
  set status = 'completed', resolved_at = pg_catalog.statement_timestamp()
  where requests.id = p_request_id returning * into v_request;
  insert into private.account_deletion_events (request_id, actor_id, action_code)
  values (p_request_id, p_actor_id, 'completed');
  return pg_catalog.jsonb_build_object('requestId', v_request.id, 'status', v_request.status, 'idempotent', false);
end;
$$;
revoke all on function public.service_complete_account_closure(uuid, uuid, uuid) from public, anon, authenticated, service_role;
grant execute on function public.service_complete_account_closure(uuid, uuid, uuid) to service_role;
