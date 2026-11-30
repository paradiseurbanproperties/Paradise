
-- Fase 13: scopes delegados administrativos, efectivos solo con correo confirmado,
-- cuenta activa y MFA AAL2. Los permisos no equivalen al rol global admin.

create table private.admin_permission_grants (
  user_id uuid not null references auth.users (id) on delete cascade,
  permission_code text not null check (permission_code in ('accounts', 'verification', 'moderation')),
  granted_by uuid not null references auth.users (id) on delete restrict,
  granted_at timestamptz not null default pg_catalog.statement_timestamp(),
  primary key (user_id, permission_code),
  constraint admin_permission_grants_no_self_grant check (user_id <> granted_by)
);

alter table private.admin_permission_grants enable row level security;
revoke all on table private.admin_permission_grants from public, anon, authenticated, service_role;
create index admin_permission_grants_permission_user_idx
  on private.admin_permission_grants (permission_code, user_id);

create function private.user_has_admin_scope(p_user_id uuid, p_permission_code text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_user_id is not null
    and p_permission_code = any (array['accounts', 'verification', 'moderation']::text[])
    and exists (
      select 1 from auth.users as users
      join private.account_controls as controls on controls.user_id = users.id
      where users.id = p_user_id
        and users.email_confirmed_at is not null
        and controls.account_status = 'active'
    )
    and (
      exists (
        select 1 from public.user_roles as roles
        where roles.user_id = p_user_id and roles.role = 'admin'
      )
      or exists (
        select 1 from private.admin_permission_grants as permissions
        where permissions.user_id = p_user_id
          and permissions.permission_code = p_permission_code
      )
    );
$$;

revoke all on function private.user_has_admin_scope(uuid, text)
  from public, anon, authenticated, service_role;

create function private.current_user_has_active_aal2_admin_permission(p_permission_code text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null
    and (select auth.jwt() ->> 'aal') = 'aal2'
    and private.user_has_admin_scope((select auth.uid()), p_permission_code);
$$;

revoke all on function private.current_user_has_active_aal2_admin_permission(text)
  from public, anon, authenticated, service_role;
grant execute on function private.current_user_has_active_aal2_admin_permission(text) to authenticated;

create function public.get_my_admin_access()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_eligible boolean := false;
  v_full_admin boolean := false;
  v_permissions text[] := array[]::text[];
begin
  if v_user_id is null then
    return pg_catalog.jsonb_build_object('isFullAdmin', false, 'permissions', v_permissions);
  end if;

  select exists (
    select 1
    from auth.users as users
    join private.account_controls as controls on controls.user_id = users.id
    where users.id = v_user_id
      and users.email_confirmed_at is not null
      and controls.account_status = 'active'
  ) into v_eligible;

  if v_eligible then
    select exists (
      select 1 from public.user_roles as roles
      where roles.user_id = v_user_id and roles.role = 'admin'
    ) into v_full_admin;

    select coalesce(pg_catalog.array_agg(permissions.permission_code order by permissions.permission_code), array[]::text[])
    into v_permissions
    from private.admin_permission_grants as permissions
    where permissions.user_id = v_user_id;
  end if;

  return pg_catalog.jsonb_build_object(
    'isFullAdmin', v_full_admin,
    'permissions', v_permissions
  );
end;
$$;

revoke all on function public.get_my_admin_access() from public, anon, authenticated, service_role;
grant execute on function public.get_my_admin_access() to authenticated;

create function public.admin_list_permission_assignments(
  p_query text default null,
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
  if not private.current_user_is_active_aal2_admin() then
    raise exception using errcode = '42501', message = 'full administrator access required';
  end if;
  if p_limit is null or p_limit < 1 or p_limit > 50
     or p_offset is null or p_offset < 0 or p_offset > 5000 then
    raise exception using errcode = '22023', message = 'permission page out of range';
  end if;
  if pg_catalog.char_length(v_query) = 1 or pg_catalog.char_length(v_query) > 64 then
    raise exception using errcode = '22023', message = 'permission search length out of range';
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
        exists (
          select 1 from public.user_roles as roles
          where roles.user_id = profiles.id and roles.role = 'admin'
        ) as is_full_admin,
        coalesce((
          select pg_catalog.array_agg(permissions.permission_code order by permissions.permission_code)
          from private.admin_permission_grants as permissions
          where permissions.user_id = profiles.id
        ), array[]::text[]) as permission_codes
      from public.profiles as profiles
      join auth.users as users on users.id = profiles.id
      join private.account_controls as controls on controls.user_id = profiles.id
      where v_query = ''
         or profiles.username like v_pattern escape '!'
         or pg_catalog.lower(profiles.display_name) like v_pattern escape '!'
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
            'isFullAdmin', page_rows.is_full_admin,
            'permissions', page_rows.permission_codes,
            'createdAt', page_rows.created_at
          ) order by page_rows.created_at desc, page_rows.username
        ) from page_rows
      ), '[]'::jsonb)
    )
  );
end;
$$;

create or replace function public.admin_set_user_permission(
  p_subject_user_id uuid,
  p_permission_code text,
  p_granted boolean,
  p_reason_code text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_user_id uuid := (select auth.uid());
  v_changed integer := 0;
begin
  if not private.current_user_is_active_aal2_admin() then
    raise exception using errcode = '42501', message = 'full administrator access required';
  end if;
  if p_subject_user_id is null or p_subject_user_id = v_actor_user_id then
    raise exception using errcode = '42501', message = 'permission action is not permitted';
  end if;
  if p_permission_code is null
    or p_permission_code not in ('accounts', 'verification', 'moderation')
    or p_granted is null
    or p_reason_code is null
    or p_reason_code not in ('access_approved', 'access_removed', 'scope_adjusted')
    or (p_granted and p_reason_code = 'access_removed')
    or (not p_granted and p_reason_code = 'access_approved')
  then
    raise exception using errcode = '22023', message = 'invalid permission assignment';
  end if;
  if exists (
    select 1 from public.user_roles as roles
    where roles.user_id = p_subject_user_id and roles.role = 'admin'
  ) then
    raise exception using errcode = '42501', message = 'full administrators do not receive delegated scopes';
  end if;

  if p_granted then
    if not exists (
      select 1
      from public.profiles as profiles
      join auth.users as users on users.id = profiles.id
      join private.account_controls as controls on controls.user_id = profiles.id
      where profiles.id = p_subject_user_id
        and users.email_confirmed_at is not null
        and controls.account_status = 'active'
    ) then
      raise exception using errcode = '42501', message = 'active confirmed account required';
    end if;

    insert into private.admin_permission_grants (user_id, permission_code, granted_by)
    values (p_subject_user_id, p_permission_code, v_actor_user_id)
    on conflict (user_id, permission_code) do nothing;
    get diagnostics v_changed = row_count;
  else
    delete from private.admin_permission_grants
    where user_id = p_subject_user_id and permission_code = p_permission_code;
    get diagnostics v_changed = row_count;
  end if;

  if v_changed > 0 then
    insert into private.admin_audit_events (
      actor_user_id, subject_user_id, action_code, outcome,
      previous_status, new_status, permission_code, reason_code
    ) values (
      v_actor_user_id,
      p_subject_user_id,
      case when p_granted then 'admin_permission_granted' else 'admin_permission_revoked' end,
      'success',
      null,
      null,
      p_permission_code,
      p_reason_code
    );
  end if;

  return pg_catalog.jsonb_build_object('changed', v_changed > 0, 'granted', p_granted);
end;
$$;

revoke all on function public.admin_list_permission_assignments(text, smallint, integer)
  from public, anon, authenticated, service_role;
grant execute on function public.admin_list_permission_assignments(text, smallint, integer) to authenticated;
revoke all on function public.admin_set_user_permission(uuid, text, boolean, text)
  from public, anon, authenticated, service_role;
grant execute on function public.admin_set_user_permission(uuid, text, boolean, text) to authenticated;

-- Extend the append-only audit shape for delegated scope changes.
alter table private.admin_audit_events
  alter column previous_status drop not null,
  alter column new_status drop not null,
  add column permission_code text;

alter table private.admin_audit_events
  drop constraint admin_audit_events_action_code_check,
  drop constraint admin_audit_events_previous_status_check,
  drop constraint admin_audit_events_new_status_check,
  drop constraint admin_audit_events_reason_code_check,
  drop constraint admin_audit_events_status_changed;

alter table private.admin_audit_events
  add constraint admin_audit_events_action_code_check
    check (action_code in ('account_status_changed', 'admin_permission_granted', 'admin_permission_revoked')),
  add constraint admin_audit_events_previous_status_check
    check (previous_status is null or previous_status in ('active', 'suspended', 'restricted')),
  add constraint admin_audit_events_new_status_check
    check (new_status is null or new_status in ('active', 'suspended', 'restricted')),
  add constraint admin_audit_events_reason_code_check
    check (reason_code in (
      'policy_violation', 'suspected_fraud', 'user_request', 'safety_risk',
      'compliance_review', 'appeal_approved', 'other_policy',
      'access_approved', 'access_removed', 'scope_adjusted'
    )),
  add constraint admin_audit_events_permission_code_check
    check (permission_code is null or permission_code in ('accounts', 'verification', 'moderation')),
  add constraint admin_audit_events_event_shape_check
    check (
      (action_code = 'account_status_changed'
        and previous_status is not null
        and new_status is not null
        and previous_status <> new_status
        and permission_code is null)
      or
      (action_code in ('admin_permission_granted', 'admin_permission_revoked')
        and previous_status is null
        and new_status is null
        and permission_code is not null)
    );

create index admin_audit_events_permission_created_idx
  on private.admin_audit_events (permission_code, created_at desc, id desc)
  where permission_code is not null;

-- Delegated accounts operators cannot change MFA, moderation, or verification staff.

create or replace function public.review_identity_verification(
  p_request_id uuid,
  p_decision text,
  p_reason_code text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reviewer_id uuid := auth.uid();
  v_applicant_id uuid;
  v_current_status text;
  v_review_id uuid;
begin
  if not private.current_user_has_active_aal2_admin_permission('verification') then
    raise exception using errcode = '42501', message = 'administrator with aal2 required';
  end if;

  if p_decision is null or p_reason_code is null
    or p_decision not in ('approved', 'rejected', 'resubmission_required', 'revoked')
    or p_reason_code not in (
      'demo_fixture_reviewed', 'image_unreadable', 'missing_information', 'inconsistent_demo', 'other'
    ) then
    raise exception using errcode = '22023', message = 'invalid review decision';
  end if;

  select requests.user_id, requests.status
  into v_applicant_id, v_current_status
  from public.verification_requests as requests
  where requests.id = p_request_id
  for update;

  if v_applicant_id is null then
    raise exception using errcode = 'P0002', message = 'verification request not found';
  end if;
  if v_applicant_id = v_reviewer_id then
    raise exception using errcode = '42501', message = 'self review is not allowed';
  end if;

  if (v_current_status = 'pending_review' and p_decision = 'revoked')
    or (v_current_status <> 'pending_review' and not (v_current_status = 'approved' and p_decision = 'revoked')) then
    raise exception using errcode = '55000', message = 'invalid verification state transition';
  end if;

  insert into public.verification_reviews (
    request_id, applicant_id, reviewer_id, decision, reason_code
  ) values (
    p_request_id, v_applicant_id, v_reviewer_id, p_decision, p_reason_code
  ) returning id into v_review_id;

  update public.verification_requests
  set status = p_decision,
      reviewed_at = pg_catalog.now(),
      closed_at = pg_catalog.now()
  where id = p_request_id;

  update public.verification_documents
  set retention_at = pg_catalog.now()
  where request_id = p_request_id;

  return v_review_id;
end;
$$;
create or replace function public.begin_verification_document_access(p_request_id uuid, p_actor_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_document_id uuid;
  v_object_path text;
  v_attempt_id uuid;
  v_reason_code text;
  v_allowed boolean := false;
  v_recent_attempts bigint;
begin
  if p_actor_id is null then
    return pg_catalog.jsonb_build_object(
      'allowed', false,
      'attempt_id', null,
      'object_path', null,
      'document_id', null,
      'reason_code', 'unauthorized_actor'
    );
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_actor_id::text, 606));

  if not private.user_has_admin_scope(p_actor_id, 'verification') then
    v_reason_code := 'unauthorized_actor';
  else
    select documents.id, documents.object_path into v_document_id, v_object_path
    from public.verification_documents as documents
    join public.verification_requests as requests on requests.id = documents.request_id
    where requests.id = p_request_id and requests.status = 'pending_review';

    if v_document_id is null then
      v_reason_code := 'request_not_pending';
    else
      select pg_catalog.count(*) into v_recent_attempts
      from public.verification_document_access_events as events
      where events.actor_id = p_actor_id
        and events.event_type in ('attempt', 'denied')
        and events.created_at > pg_catalog.now() - interval '1 hour';

      if v_recent_attempts >= 20 then
        v_reason_code := 'rate_limited';
      else
        v_allowed := true;
      end if;
    end if;
  end if;

  if v_allowed then
    insert into public.verification_document_access_events (
      request_id, document_id, actor_id, event_type
    ) values (
      p_request_id, v_document_id, p_actor_id, 'attempt'
    ) returning id into v_attempt_id;
  else
    insert into public.verification_document_access_events (
      request_id, document_id, actor_id, event_type, reason_code
    ) values (
      p_request_id, v_document_id, p_actor_id, 'denied', v_reason_code
    );
  end if;

  return pg_catalog.jsonb_build_object(
    'allowed', v_allowed,
    'attempt_id', v_attempt_id,
    'document_id', v_document_id,
    'object_path', v_object_path,
    'reason_code', v_reason_code
  );
end;
$$;
create or replace function public.transition_listing(
  p_listing_id uuid,
  p_action text,
  p_reason_code text default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_id uuid := auth.uid();
  v_listing public.listings%rowtype;
  v_is_admin boolean;
  v_new_status text;
  v_reason_code text;
begin
  if v_actor_id is null then
    raise exception using errcode = '28000', message = 'authentication required';
  end if;

  select listings.* into v_listing
  from public.listings as listings
  where listings.id = p_listing_id
  for update;

  if not found then
    raise exception using errcode = '42501', message = 'listing unavailable';
  end if;

  select private.current_user_has_active_aal2_admin_permission('moderation')
  into v_is_admin;

  if p_action = 'submit_for_review'
    and v_listing.seller_id = v_actor_id
    and v_listing.status in ('draft', 'paused', 'rejected')
  then
    if not private.user_is_eligible_to_publish(v_actor_id) then
      raise exception using errcode = '42501', message = 'verified active account required';
    end if;
    if not exists (
      select 1 from public.categories as categories
      where categories.id = v_listing.category_id and categories.is_active
    ) then
      raise exception using errcode = '22023', message = 'active category required';
    end if;
    v_new_status := 'pending_review';
    v_reason_code := 'submitted_for_review';
  elsif p_action = 'pause'
    and v_listing.seller_id = v_actor_id
    and v_listing.status = 'active'
  then
    v_new_status := 'paused';
    v_reason_code := 'seller_paused';
  elsif p_action = 'archive'
    and v_listing.seller_id = v_actor_id
    and v_listing.status in ('draft', 'paused', 'rejected')
  then
    v_new_status := 'archived';
    v_reason_code := 'seller_archived';
  elsif p_action in ('approve', 'reject')
    and v_is_admin
    and v_listing.status = 'pending_review'
    and v_listing.seller_id <> v_actor_id
  then
    if p_action = 'approve' then
      if not private.user_is_eligible_to_publish(v_listing.seller_id) then
        raise exception using errcode = '42501', message = 'seller is no longer eligible';
      end if;
      v_new_status := 'active';
      v_reason_code := 'moderation_approved';
    else
      if p_reason_code is null
        or p_reason_code not in ('prohibited_item', 'incomplete_listing', 'image_policy', 'other')
      then
        raise exception using errcode = '22023', message = 'valid moderation reason required';
      end if;
      v_new_status := 'rejected';
      v_reason_code := p_reason_code;
    end if;
  else
    raise exception using errcode = '42501', message = 'listing transition not allowed';
  end if;

  perform pg_catalog.set_config('app.listing_status_reason', v_reason_code, true);
  update public.listings
  set status = v_new_status
  where id = p_listing_id;

  return v_new_status;
end;
$$;
create or replace function public.review_listing_report(
  p_report_id uuid,
  p_resolution_code text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reviewer_id uuid := auth.uid();
  v_is_admin boolean;
  v_report public.listing_reports%rowtype;
  v_listing public.listings%rowtype;
  v_new_status text;
begin
  if v_reviewer_id is null then
    raise exception using errcode = '28000', message = 'authentication required';
  end if;
  select private.current_user_has_active_aal2_admin_permission('moderation')
  into v_is_admin;
  if not v_is_admin then
    raise exception using errcode = '42501', message = 'administrator AAL2 required';
  end if;
  if p_resolution_code is null or p_resolution_code not in (
    'listing_removed', 'no_violation', 'already_unavailable'
  ) then
    raise exception using errcode = '22023', message = 'invalid report resolution';
  end if;

  select reports.* into v_report
  from public.listing_reports as reports
  where reports.id = p_report_id
  for update;
  if not found or v_report.status <> 'open' then
    raise exception using errcode = '42501', message = 'open report unavailable';
  end if;
  if v_report.reporter_id = v_reviewer_id or v_report.listing_seller_id = v_reviewer_id then
    raise exception using errcode = '42501', message = 'conflicted moderator';
  end if;

  if v_report.listing_id is not null then
    select listings.* into v_listing
    from public.listings as listings
    where listings.id = v_report.listing_id
    for update;
  end if;

  if p_resolution_code = 'listing_removed' then
    if v_report.listing_id is null or not found or v_listing.status <> 'active'
      or v_listing.seller_id = v_reviewer_id
    then
      raise exception using errcode = '22023', message = 'listing must be active to remove';
    end if;
    perform pg_catalog.set_config('app.listing_status_reason', 'report_confirmed', true);
    update public.listings set status = 'rejected' where id = v_listing.id;
    v_new_status := 'action_taken';
  elsif p_resolution_code = 'already_unavailable' then
    if v_report.listing_id is not null and found and v_listing.status = 'active' then
      raise exception using errcode = '22023', message = 'listing is still active';
    end if;
    v_new_status := 'dismissed';
  else
    v_new_status := 'dismissed';
  end if;

  update public.listing_reports
  set status = v_new_status,
      resolution_code = p_resolution_code,
      reviewed_by = v_reviewer_id,
      reviewed_at = pg_catalog.clock_timestamp()
  where id = v_report.id;

  insert into public.listing_report_events (
    report_id, actor_id, event_type, previous_status, new_status, resolution_code
  ) values (
    v_report.id,
    v_reviewer_id,
    case when v_new_status = 'action_taken' then 'listing_removed' else 'dismissed' end,
    'open',
    v_new_status,
    p_resolution_code
  );

  return v_new_status;
end;
$$;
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
create or replace function public.admin_set_account_status(
  p_subject_user_id uuid,
  p_new_status text,
  p_reason_code text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_user_id uuid := (select auth.uid());
  v_previous_status text;
begin
  if not private.current_user_has_active_aal2_admin_permission('accounts') then
    raise exception using errcode = '42501', message = 'administrator access required';
  end if;
  if p_subject_user_id is null or p_subject_user_id = v_actor_user_id then
    raise exception using errcode = '42501', message = 'account action is not permitted';
  end if;
  if p_new_status is null or p_new_status not in ('active', 'suspended', 'restricted') then
    raise exception using errcode = '22023', message = 'account status requires a separate workflow';
  end if;
  if p_reason_code is null or p_reason_code not in (
    'policy_violation', 'suspected_fraud', 'user_request', 'safety_risk',
    'compliance_review', 'appeal_approved', 'other_policy'
  ) then
    raise exception using errcode = '22023', message = 'invalid account action reason';
  end if;
  if p_new_status = 'active' and p_reason_code not in ('user_request', 'appeal_approved', 'compliance_review') then
    raise exception using errcode = '22023', message = 'reactivation requires an approved reason';
  end if;

  select controls.account_status into v_previous_status
  from private.account_controls as controls
  join auth.users as users on users.id = controls.user_id
  join public.profiles as profiles on profiles.id = controls.user_id
  where controls.user_id = p_subject_user_id
  for update of controls;

  if not found then
    raise exception using errcode = 'P0002', message = 'account not found';
  end if;
  if exists (
    select 1 from public.user_roles as roles
    where roles.user_id = p_subject_user_id and roles.role = 'admin'
  ) or exists (
    select 1 from private.admin_permission_grants as permissions
    where permissions.user_id = p_subject_user_id
  ) then
    raise exception using errcode = '42501', message = 'administrator accounts require a separate review';
  end if;
  if v_previous_status = 'closed' then
    raise exception using errcode = '55000', message = 'closed accounts require the privacy workflow';
  end if;

  if v_previous_status = p_new_status then
    return pg_catalog.jsonb_build_object('changed', false, 'status', v_previous_status);
  end if;

  update private.account_controls
  set account_status = p_new_status
  where user_id = p_subject_user_id;

  insert into private.admin_audit_events (
    actor_user_id, subject_user_id, action_code, outcome,
    previous_status, new_status, reason_code
  ) values (
    v_actor_user_id, p_subject_user_id, 'account_status_changed', 'success',
    v_previous_status, p_new_status, p_reason_code
  );

  return pg_catalog.jsonb_build_object('changed', true, 'status', p_new_status);
end;
$$;

create or replace function public.admin_recent_audit_events(
  p_limit smallint default 50,
  p_offset integer default 0
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.current_user_has_active_aal2_admin_permission('accounts') then
    raise exception using errcode = '42501', message = 'administrator access required';
  end if;
  if p_limit is null or p_limit < 1 or p_limit > 100
     or p_offset is null or p_offset < 0 or p_offset > 5000 then
    raise exception using errcode = '22023', message = 'audit page out of range';
  end if;

  return (
    with visible_events as (
      select events.*
      from private.admin_audit_events as events
      where private.current_user_is_active_aal2_admin()
         or events.action_code = 'account_status_changed'
    ), page_rows as (
      select events.*
      from visible_events as events
      order by events.created_at desc, events.id desc
      limit p_limit offset p_offset
    )
    select pg_catalog.jsonb_build_object(
      'total', (select pg_catalog.count(*)::text from visible_events),
      'limit', p_limit,
      'offset', p_offset,
      'items', coalesce((
        select pg_catalog.jsonb_agg(
          pg_catalog.jsonb_build_object(
            'eventId', page_rows.id::text,
            'actorUserId', page_rows.actor_user_id::text,
            'actorUsername', actor.username,
            'subjectUserId', page_rows.subject_user_id::text,
            'subjectUsername', subject.username,
            'action', page_rows.action_code,
            'outcome', page_rows.outcome,
            'previousStatus', page_rows.previous_status,
            'newStatus', page_rows.new_status,
            'permissionCode', page_rows.permission_code,
            'reasonCode', page_rows.reason_code,
            'createdAt', page_rows.created_at
          ) order by page_rows.created_at desc, page_rows.id desc
        )
        from page_rows
        left join public.profiles as actor on actor.id = page_rows.actor_user_id
        left join public.profiles as subject on subject.id = page_rows.subject_user_id
      ), '[]'::jsonb)
    )
  );
end;
$$;


revoke all on function public.admin_list_accounts(text, text, smallint, integer) from public, anon, authenticated, service_role;
grant execute on function public.admin_list_accounts(text, text, smallint, integer) to authenticated;
revoke all on function public.admin_set_account_status(uuid, text, text) from public, anon, authenticated, service_role;
grant execute on function public.admin_set_account_status(uuid, text, text) to authenticated;
revoke all on function public.admin_recent_audit_events(smallint, integer) from public, anon, authenticated, service_role;
grant execute on function public.admin_recent_audit_events(smallint, integer) to authenticated;
revoke all on function public.admin_list_permission_assignments(text, smallint, integer) from public, anon, authenticated, service_role;
grant execute on function public.admin_list_permission_assignments(text, smallint, integer) to authenticated;
revoke all on function public.admin_set_user_permission(uuid, text, boolean, text) from public, anon, authenticated, service_role;
grant execute on function public.admin_set_user_permission(uuid, text, boolean, text) to authenticated;


drop policy "AAL2 administrators read the verification queue" on public.verification_requests;
create policy "AAL2 administrators read the verification queue"
on public.verification_requests for select to authenticated
using ((select private.current_user_has_active_aal2_admin_permission('verification')));

drop policy "AAL2 administrators read verification decisions" on public.verification_reviews;
create policy "AAL2 administrators read verification decisions"
on public.verification_reviews for select to authenticated
using ((select private.current_user_has_active_aal2_admin_permission('verification')));

drop policy "AAL2 administrators read pending listings" on public.listings;
create policy "AAL2 administrators read pending listings"
on public.listings for select to authenticated
using (
  (select private.current_user_has_active_aal2_admin_permission('moderation'))
  and status = 'pending_review'
);

drop policy "AAL2 administrators read pending listing images" on public.listing_images;
create policy "AAL2 administrators read pending listing images"
on public.listing_images for select to authenticated
using (
  (select private.current_user_has_active_aal2_admin_permission('moderation'))
  and exists (
    select 1 from public.listings as listings
    where listings.id = listing_id and listings.status = 'pending_review'
  )
);

drop policy "AAL2 administrators read listing status history" on public.listing_status_history;
create policy "AAL2 administrators read listing status history"
on public.listing_status_history for select to authenticated
using ((select private.current_user_has_active_aal2_admin_permission('moderation')));

drop policy "AAL2 moderators read reports for other sellers" on public.listing_reports;
create policy "AAL2 moderators read reports for other sellers"
on public.listing_reports for select to authenticated
using (
  (select private.current_user_has_active_aal2_admin_permission('moderation'))
  and listing_seller_id is distinct from (select auth.uid())
);

drop policy "AAL2 moderators read listings with open reports" on public.listings;
create policy "AAL2 moderators read listings with open reports"
on public.listings for select to authenticated
using (
  (select private.current_user_has_active_aal2_admin_permission('moderation'))
  and seller_id is distinct from (select auth.uid())
  and exists (
    select 1 from public.listing_reports as reports
    where reports.listing_id = listings.id
      and reports.status = 'open'
      and reports.listing_seller_id is distinct from (select auth.uid())
  )
);

drop policy "AAL2 moderators read images for open reports" on public.listing_images;
create policy "AAL2 moderators read images for open reports"
on public.listing_images for select to authenticated
using (
  (select private.current_user_has_active_aal2_admin_permission('moderation'))
  and exists (
    select 1 from public.listing_reports as reports
    where reports.listing_id = listing_images.listing_id
      and reports.status = 'open'
      and reports.listing_seller_id is distinct from (select auth.uid())
  )
);

drop policy "AAL2 moderators read listing report events" on public.listing_report_events;
create policy "AAL2 moderators read listing report events"
on public.listing_report_events for select to authenticated
using (
  (select private.current_user_has_active_aal2_admin_permission('moderation'))
  and exists (
    select 1 from public.listing_reports as reports
    where reports.id = listing_report_events.report_id
      and reports.listing_seller_id is distinct from (select auth.uid())
  )
);

drop policy "AAL2 moderators read Storage objects for open reports" on storage.objects;
create policy "AAL2 moderators read Storage objects for open reports"
on storage.objects for select to authenticated
using (
  bucket_id = 'listing-images'
  and (select private.current_user_has_active_aal2_admin_permission('moderation'))
  and exists (
    select 1
    from public.listing_images as images
    join public.listing_reports as reports on reports.listing_id = images.listing_id
    where images.storage_path = objects.name
      and reports.status = 'open'
      and reports.listing_seller_id is distinct from (select auth.uid())
  )
);

drop policy "AAL2 moderators read pending listing image objects" on storage.objects;
create policy "AAL2 moderators read pending listing image objects"
on storage.objects for select to authenticated
using (
  bucket_id = 'listing-images'
  and (select private.current_user_has_active_aal2_admin_permission('moderation'))
  and exists (
    select 1
    from public.listing_images as images
    join public.listings as listings on listings.id = images.listing_id
    where images.storage_path = objects.name
      and listings.status = 'pending_review'
  )
);

create or replace function private.can_moderate_review_case(p_report_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.current_user_has_active_aal2_admin_permission('moderation')
    and exists (
      select 1
      from public.review_reports as reports
      join public.reviews as reviews on reviews.id = reports.review_id
      where reports.id = p_report_id
        and reports.reporter_id is distinct from (select auth.uid())
        and reviews.reviewer_id is distinct from (select auth.uid())
        and reviews.subject_id is distinct from (select auth.uid())
    );
$$;

revoke all on function private.can_moderate_review_case(uuid) from public, anon, authenticated, service_role;
grant execute on function private.can_moderate_review_case(uuid) to authenticated;

