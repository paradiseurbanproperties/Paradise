-- Fase 13: directorio administrativo y cambio de estado auditado.
-- El registro guarda códigos controlados, no texto libre, mensajes ni datos de identidad.

create table private.admin_audit_events (
  id bigint generated always as identity primary key,
  actor_user_id uuid not null,
  subject_user_id uuid not null,
  action_code text not null check (action_code = 'account_status_changed'),
  outcome text not null check (outcome = 'success'),
  previous_status text not null check (previous_status in ('active', 'suspended', 'restricted')),
  new_status text not null check (new_status in ('active', 'suspended', 'restricted')),
  reason_code text not null check (reason_code in (
    'policy_violation', 'suspected_fraud', 'user_request', 'safety_risk',
    'compliance_review', 'appeal_approved', 'other_policy'
  )),
  created_at timestamptz not null default pg_catalog.statement_timestamp(),
  constraint admin_audit_events_no_self_action check (actor_user_id <> subject_user_id),
  constraint admin_audit_events_status_changed check (previous_status <> new_status)
);

alter table private.admin_audit_events enable row level security;
revoke all on table private.admin_audit_events from public, anon, authenticated, service_role;

create index admin_audit_events_created_idx
  on private.admin_audit_events (created_at desc, id desc);
create index admin_audit_events_subject_idx
  on private.admin_audit_events (subject_user_id, created_at desc, id desc);

create function private.prevent_admin_audit_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception using errcode = '55000', message = 'administrative audit records are append-only';
end;
$$;

revoke all on function private.prevent_admin_audit_mutation() from public, anon, authenticated, service_role;

create trigger admin_audit_events_immutable
before update or delete on private.admin_audit_events
for each row execute function private.prevent_admin_audit_mutation();

create function public.admin_list_accounts(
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
  if not private.current_user_is_active_aal2_admin() then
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

revoke all on function public.admin_list_accounts(text, text, smallint, integer)
  from public, anon, authenticated, service_role;
grant execute on function public.admin_list_accounts(text, text, smallint, integer) to authenticated;

create function public.admin_set_account_status(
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
  if not private.current_user_is_active_aal2_admin() then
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

revoke all on function public.admin_set_account_status(uuid, text, text)
  from public, anon, authenticated, service_role;
grant execute on function public.admin_set_account_status(uuid, text, text) to authenticated;

create function public.admin_recent_audit_events(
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
  if not private.current_user_is_active_aal2_admin() then
    raise exception using errcode = '42501', message = 'administrator access required';
  end if;
  if p_limit is null or p_limit < 1 or p_limit > 100
     or p_offset is null or p_offset < 0 or p_offset > 5000 then
    raise exception using errcode = '22023', message = 'audit page out of range';
  end if;

  return (
    with page_rows as (
      select events.*
      from private.admin_audit_events as events
      order by events.created_at desc, events.id desc
      limit p_limit offset p_offset
    )
    select pg_catalog.jsonb_build_object(
      'total', (select pg_catalog.count(*)::text from private.admin_audit_events),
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

revoke all on function public.admin_recent_audit_events(smallint, integer)
  from public, anon, authenticated, service_role;
grant execute on function public.admin_recent_audit_events(smallint, integer) to authenticated;
