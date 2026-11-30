create or replace function public.request_account_deletion()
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
  perform 1 from public.profiles as profiles where profiles.id = v_user_id for update;
  if not found then raise exception 'Account unavailable' using errcode = '42501'; end if;
  select controls.account_status into v_account_status
  from private.account_controls as controls where controls.user_id = v_user_id for update;
  if not found or v_account_status = 'closed' then
    raise exception 'Account is closed or unavailable' using errcode = '55000';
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
