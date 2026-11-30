-- A bounded, read-only queue for accounts staff with MFA. Processing remains manual.
create function public.admin_list_account_deletion_requests(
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
    select requests.id, requests.requested_at, profiles.username, profiles.display_name
    from private.account_deletion_requests as requests
    join public.profiles as profiles on profiles.id = requests.user_id
    where requests.status = 'pending'
    order by requests.requested_at, requests.id
    limit p_limit offset p_offset
  )
  select pg_catalog.jsonb_build_object(
    'total', (select pg_catalog.count(*)::text from private.account_deletion_requests where status = 'pending'),
    'items', coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
      'requestId', page.id,
      'requestedAt', page.requested_at,
      'username', page.username,
      'displayName', page.display_name
    ) order by page.requested_at, page.id) from page), '[]'::jsonb)
  ) into v_result;
  return v_result;
end;
$$;

revoke all on function public.admin_list_account_deletion_requests(smallint, integer) from public, anon, authenticated, service_role;
grant execute on function public.admin_list_account_deletion_requests(smallint, integer) to authenticated;
