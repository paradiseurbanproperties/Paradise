-- The account directory marks global and delegated staff alike so the UI can
-- avoid presenting status actions that the database will reject.
create or replace function public.admin_list_accounts(
  p_query text default null,
  p_status text default null,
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
  v_query text := pg_catalog.lower(pg_catalog.btrim(coalesce(p_query, '')));
  v_pattern text;
begin
  if not private.current_user_has_active_aal2_admin_permission('accounts') then
    raise exception using errcode = '42501', message = 'administrator access required';
  end if;
  if p_status is not null and p_status not in ('active', 'suspended', 'restricted', 'closed') then
    raise exception using errcode = '22023', message = 'invalid account status filter';
  end if;
  if p_limit is null or p_limit < 1 or p_limit > 50
     or p_offset is null or p_offset < 0 or p_offset > 5000 then
    raise exception using errcode = '22023', message = 'account page out of range';
  end if;
  if pg_catalog.char_length(v_query) = 1 or pg_catalog.char_length(v_query) > 64 then
    raise exception using errcode = '22023', message = 'account search length out of range';
  end if;

  v_pattern := pg_catalog.replace(
    pg_catalog.replace(pg_catalog.replace(v_query, '!', '!!'), '%', '!%'), '_', '!_'
  ) || '%';

  return (
    with matching_accounts as (
      select
        profiles.id,
        profiles.username,
        profiles.display_name,
        profiles.created_at,
        controls.account_status,
        (users.email_confirmed_at is not null) as email_confirmed,
        coalesce(verification.status, 'unverified') as verification_status,
        exists (
          select 1 from public.user_roles as roles
          where roles.user_id = profiles.id and roles.role = 'admin'
        ) or exists (
          select 1 from private.admin_permission_grants as permissions
          where permissions.user_id = profiles.id
        ) as is_admin
      from public.profiles as profiles
      join auth.users as users on users.id = profiles.id
      join private.account_controls as controls on controls.user_id = profiles.id
      left join lateral (
        select requests.status
        from public.verification_requests as requests
        where requests.user_id = profiles.id
        order by requests.created_at desc, requests.id desc
        limit 1
      ) as verification on true
      where (p_status is null or controls.account_status = p_status)
        and (
          v_query = ''
          or profiles.username like v_pattern escape '!'
          or pg_catalog.lower(profiles.display_name) like v_pattern escape '!'
        )
    ), page_rows as (
      select * from matching_accounts
      order by created_at desc, username
      limit p_limit offset p_offset
    )
    select pg_catalog.jsonb_build_object(
      'total', (select pg_catalog.count(*)::text from matching_accounts),
      'limit', p_limit,
      'offset', p_offset,
      'items', coalesce((
        select pg_catalog.jsonb_agg(
          pg_catalog.jsonb_build_object(
            'userId', page_rows.id::text,
            'username', page_rows.username,
            'displayName', page_rows.display_name,
            'accountStatus', page_rows.account_status,
            'emailConfirmed', page_rows.email_confirmed,
            'verificationStatus', page_rows.verification_status,
            'isAdmin', page_rows.is_admin,
            'createdAt', page_rows.created_at
          ) order by page_rows.created_at desc, page_rows.username
        ) from page_rows
      ), '[]'::jsonb)
    )
  );
end;
$$;
