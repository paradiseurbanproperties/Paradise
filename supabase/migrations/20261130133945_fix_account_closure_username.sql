create or replace function public.begin_my_account_closure(p_confirmation text)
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
  set username = 'cerrada_' || pg_catalog.substr(pg_catalog.replace(v_user_id::text, '-', ''), 1, 20),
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
