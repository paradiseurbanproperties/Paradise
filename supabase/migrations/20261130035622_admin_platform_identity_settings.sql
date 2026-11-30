-- Fase 13: identidad pública versionada, lectura acotada y mutación admin+AAL2.

create table private.platform_identity_settings (
  singleton boolean primary key default true check (singleton),
  site_name text not null check (site_name = pg_catalog.btrim(site_name) and pg_catalog.char_length(site_name) between 1 and 60),
  tagline text not null check (tagline = pg_catalog.btrim(tagline) and pg_catalog.char_length(tagline) between 1 and 140),
  support_email text,
  updated_at timestamptz not null default pg_catalog.statement_timestamp(),
  updated_by uuid,
  constraint platform_identity_support_email_check check (
    support_email is null or (
      support_email = pg_catalog.lower(pg_catalog.btrim(support_email))
      and pg_catalog.char_length(support_email) <= 254
      and support_email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
    )
  )
);

insert into private.platform_identity_settings (singleton, site_name, tagline)
values (true, 'Paradise', 'Dale una segunda vida. Construye un mejor planeta.')
on conflict (singleton) do nothing;

create table private.platform_identity_audit_events (
  id bigint generated always as identity primary key,
  actor_user_id uuid not null,
  previous_values jsonb not null,
  new_values jsonb not null,
  changed_at timestamptz not null default pg_catalog.statement_timestamp(),
  constraint platform_identity_audit_values_object check (
    pg_catalog.jsonb_typeof(previous_values) = 'object'
    and pg_catalog.jsonb_typeof(new_values) = 'object'
  ),
  constraint platform_identity_audit_values_changed check (previous_values <> new_values)
);

create index platform_identity_audit_changed_idx
  on private.platform_identity_audit_events (changed_at desc, id desc);

create table private.platform_identity_change_requests (
  request_id uuid primary key,
  actor_user_id uuid not null,
  requested_values jsonb not null,
  changed boolean not null,
  response jsonb not null,
  created_at timestamptz not null default pg_catalog.statement_timestamp(),
  constraint platform_identity_request_values_object check (
    pg_catalog.jsonb_typeof(requested_values) = 'object'
    and pg_catalog.jsonb_typeof(response) = 'object'
  )
);

alter table private.platform_identity_settings enable row level security;
alter table private.platform_identity_audit_events enable row level security;
alter table private.platform_identity_change_requests enable row level security;
revoke all on table private.platform_identity_settings,
  private.platform_identity_audit_events,
  private.platform_identity_change_requests
  from public, anon, authenticated, service_role;

create function private.prevent_platform_identity_history_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception using errcode = '55000', message = 'platform identity history is immutable';
end;
$$;

revoke all on function private.prevent_platform_identity_history_mutation()
  from public, anon, authenticated, service_role;

create trigger platform_identity_audit_immutable
before update or delete on private.platform_identity_audit_events
for each row execute function private.prevent_platform_identity_history_mutation();

create trigger platform_identity_requests_immutable
before update or delete on private.platform_identity_change_requests
for each row execute function private.prevent_platform_identity_history_mutation();

create function public.get_public_platform_identity()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select pg_catalog.jsonb_build_object(
    'siteName', settings.site_name,
    'tagline', settings.tagline,
    'supportEmail', settings.support_email
  )
  from private.platform_identity_settings as settings
  where settings.singleton
$$;

revoke all on function public.get_public_platform_identity()
  from public, anon, authenticated, service_role;
grant execute on function public.get_public_platform_identity() to anon, authenticated;

create function public.admin_get_platform_identity()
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

  return (
    select pg_catalog.jsonb_build_object(
      'settings', pg_catalog.jsonb_build_object(
        'siteName', settings.site_name,
        'tagline', settings.tagline,
        'supportEmail', settings.support_email,
        'updatedAt', settings.updated_at,
        'updatedBy', settings.updated_by
      ),
      'recentChanges', coalesce((
        select pg_catalog.jsonb_agg(
          pg_catalog.jsonb_build_object(
            'eventId', events.id::text,
            'actorUsername', profiles.username,
            'previousValues', events.previous_values,
            'newValues', events.new_values,
            'changedAt', events.changed_at
          ) order by events.changed_at desc, events.id desc
        )
        from (
          select audit.*
          from private.platform_identity_audit_events as audit
          order by audit.changed_at desc, audit.id desc
          limit 20
        ) as events
        left join public.profiles as profiles on profiles.id = events.actor_user_id
      ), '[]'::jsonb)
    )
    from private.platform_identity_settings as settings
    where settings.singleton
  );
end;
$$;

revoke all on function public.admin_get_platform_identity()
  from public, anon, authenticated, service_role;
grant execute on function public.admin_get_platform_identity() to authenticated;

create function public.admin_set_platform_identity(
  p_site_name text,
  p_tagline text,
  p_support_email text,
  p_client_request_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_site_name text := pg_catalog.btrim(coalesce(p_site_name, ''));
  v_tagline text := pg_catalog.btrim(coalesce(p_tagline, ''));
  v_support_email text := nullif(pg_catalog.lower(pg_catalog.btrim(coalesce(p_support_email, ''))), '');
  v_requested_values jsonb;
  v_previous_values jsonb;
  v_existing private.platform_identity_change_requests%rowtype;
  v_settings private.platform_identity_settings%rowtype;
  v_changed boolean;
  v_response jsonb;
begin
  if not private.current_user_is_active_aal2_admin() then
    raise exception using errcode = '42501', message = 'administrator access required';
  end if;

  if p_client_request_id is null
     or pg_catalog.char_length(v_site_name) not between 1 and 60
     or pg_catalog.char_length(v_tagline) not between 1 and 140
     or (v_support_email is not null and (
       pg_catalog.char_length(v_support_email) > 254
       or v_support_email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
     )) then
    raise exception using errcode = '22023', message = 'invalid platform identity';
  end if;

  v_requested_values := pg_catalog.jsonb_build_object(
    'siteName', v_site_name,
    'tagline', v_tagline,
    'supportEmail', v_support_email
  );

  select * into strict v_settings
  from private.platform_identity_settings as settings
  where settings.singleton
  for update;

  select * into v_existing
  from private.platform_identity_change_requests as requests
  where requests.request_id = p_client_request_id;
  if found then
    if v_existing.actor_user_id <> v_actor or v_existing.requested_values <> v_requested_values then
      raise exception using errcode = '22023', message = 'request id was reused with a different payload';
    end if;
    return v_existing.response;
  end if;

  v_previous_values := pg_catalog.jsonb_build_object(
    'siteName', v_settings.site_name,
    'tagline', v_settings.tagline,
    'supportEmail', v_settings.support_email
  );
  v_changed := v_previous_values <> v_requested_values;

  if v_changed then
    update private.platform_identity_settings as settings
    set site_name = v_site_name,
        tagline = v_tagline,
        support_email = v_support_email,
        updated_at = pg_catalog.statement_timestamp(),
        updated_by = v_actor
    where settings.singleton;

    insert into private.platform_identity_audit_events (
      actor_user_id, previous_values, new_values
    ) values (
      v_actor, v_previous_values, v_requested_values
    );
  end if;

  v_response := pg_catalog.jsonb_build_object(
    'changed', v_changed,
    'settings', v_requested_values,
    'updatedAt', case when v_changed then pg_catalog.statement_timestamp() else v_settings.updated_at end
  );

  insert into private.platform_identity_change_requests (
    request_id, actor_user_id, requested_values, changed, response
  ) values (
    p_client_request_id, v_actor, v_requested_values, v_changed, v_response
  );

  return v_response;
end;
$$;

revoke all on function public.admin_set_platform_identity(text, text, text, uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.admin_set_platform_identity(text, text, text, uuid) to authenticated;
