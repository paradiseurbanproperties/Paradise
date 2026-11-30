-- Fase 13: límite de imágenes operativo, auditable y administrable con MFA.

create table private.platform_listing_settings (
  singleton boolean primary key default true check (singleton),
  max_listing_images smallint not null default 10
    check (max_listing_images between 1 and 10),
  updated_at timestamptz not null default pg_catalog.statement_timestamp(),
  updated_by uuid
);

insert into private.platform_listing_settings (singleton, max_listing_images)
values (true, 10)
on conflict (singleton) do nothing;

create table private.platform_listing_setting_audit_events (
  id bigint generated always as identity primary key,
  actor_user_id uuid not null,
  previous_max_listing_images smallint not null,
  new_max_listing_images smallint not null,
  changed_at timestamptz not null default pg_catalog.statement_timestamp(),
  constraint platform_listing_setting_audit_changed
    check (previous_max_listing_images <> new_max_listing_images)
);

create index platform_listing_setting_audit_changed_idx
  on private.platform_listing_setting_audit_events (changed_at desc, id desc);

create table private.platform_listing_setting_change_requests (
  request_id uuid primary key,
  actor_user_id uuid not null,
  requested_max_listing_images smallint not null
    check (requested_max_listing_images between 1 and 10),
  changed boolean not null,
  response jsonb not null check (pg_catalog.jsonb_typeof(response) = 'object'),
  created_at timestamptz not null default pg_catalog.statement_timestamp()
);

alter table private.platform_listing_settings enable row level security;
alter table private.platform_listing_setting_audit_events enable row level security;
alter table private.platform_listing_setting_change_requests enable row level security;
revoke all on table private.platform_listing_settings,
  private.platform_listing_setting_audit_events,
  private.platform_listing_setting_change_requests
  from public, anon, authenticated, service_role;

create function private.prevent_platform_listing_setting_history_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception using errcode = '55000', message = 'platform listing setting history is immutable';
end;
$$;

revoke all on function private.prevent_platform_listing_setting_history_mutation()
  from public, anon, authenticated, service_role;

create trigger platform_listing_setting_audit_immutable
before update or delete on private.platform_listing_setting_audit_events
for each row execute function private.prevent_platform_listing_setting_history_mutation();

create trigger platform_listing_setting_requests_immutable
before update or delete on private.platform_listing_setting_change_requests
for each row execute function private.prevent_platform_listing_setting_history_mutation();

create function public.get_listing_image_limit()
returns smallint
language sql
stable
security definer
set search_path = ''
as $$
  select settings.max_listing_images
  from private.platform_listing_settings as settings
  where settings.singleton
$$;

revoke all on function public.get_listing_image_limit()
  from public, anon, authenticated, service_role;
grant execute on function public.get_listing_image_limit() to authenticated;

create function private.lock_listing_image_limit_for_upload()
returns smallint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_max_listing_images smallint;
begin
  select settings.max_listing_images into v_max_listing_images
  from private.platform_listing_settings as settings
  where settings.singleton
  for share;

  if not found then
    raise exception using errcode = '55000', message = 'listing image settings unavailable';
  end if;

  return v_max_listing_images;
end;
$$;

revoke all on function private.lock_listing_image_limit_for_upload()
  from public, anon, authenticated, service_role;
grant execute on function private.lock_listing_image_limit_for_upload() to service_role;

create function public.admin_get_listing_image_settings()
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
        'maxListingImages', settings.max_listing_images,
        'updatedAt', settings.updated_at
      ),
      'recentChanges', coalesce((
        select pg_catalog.jsonb_agg(
          pg_catalog.jsonb_build_object(
            'eventId', events.id::text,
            'actorUsername', profiles.username,
            'previousMaxListingImages', events.previous_max_listing_images,
            'newMaxListingImages', events.new_max_listing_images,
            'changedAt', events.changed_at
          ) order by events.changed_at desc, events.id desc
        )
        from (
          select audit.*
          from private.platform_listing_setting_audit_events as audit
          order by audit.changed_at desc, audit.id desc
          limit 20
        ) as events
        left join public.profiles as profiles on profiles.id = events.actor_user_id
      ), '[]'::jsonb)
    )
    from private.platform_listing_settings as settings
    where settings.singleton
  );
end;
$$;

revoke all on function public.admin_get_listing_image_settings()
  from public, anon, authenticated, service_role;
grant execute on function public.admin_get_listing_image_settings() to authenticated;

create function public.admin_set_listing_image_limit(
  p_max_listing_images smallint,
  p_client_request_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_requested_values jsonb;
  v_previous_values jsonb;
  v_existing private.platform_listing_setting_change_requests%rowtype;
  v_settings private.platform_listing_settings%rowtype;
  v_changed boolean;
  v_updated_at timestamptz;
  v_response jsonb;
begin
  if not private.current_user_is_active_aal2_admin() then
    raise exception using errcode = '42501', message = 'administrator access required';
  end if;

  if p_client_request_id is null
     or p_max_listing_images is null
     or p_max_listing_images not between 1 and 10 then
    raise exception using errcode = '22023', message = 'invalid listing image limit';
  end if;

  v_requested_values := pg_catalog.jsonb_build_object(
    'maxListingImages', p_max_listing_images
  );

  select * into strict v_settings
  from private.platform_listing_settings as settings
  where settings.singleton
  for update;

  select * into v_existing
  from private.platform_listing_setting_change_requests as requests
  where requests.request_id = p_client_request_id;
  if found then
    if v_existing.actor_user_id <> v_actor
       or v_existing.requested_max_listing_images <> p_max_listing_images then
      raise exception using errcode = '22023', message = 'request id was reused with a different payload';
    end if;
    return v_existing.response;
  end if;

  v_previous_values := pg_catalog.jsonb_build_object(
    'maxListingImages', v_settings.max_listing_images
  );
  v_changed := v_settings.max_listing_images <> p_max_listing_images;
  v_updated_at := v_settings.updated_at;

  if v_changed then
    v_updated_at := pg_catalog.statement_timestamp();

    update private.platform_listing_settings as settings
    set max_listing_images = p_max_listing_images,
        updated_at = v_updated_at,
        updated_by = v_actor
    where settings.singleton;

    insert into private.platform_listing_setting_audit_events (
      actor_user_id, previous_max_listing_images, new_max_listing_images
    ) values (
      v_actor, v_settings.max_listing_images, p_max_listing_images
    );
  end if;

  v_response := pg_catalog.jsonb_build_object(
    'changed', v_changed,
    'settings', v_requested_values,
    'updatedAt', v_updated_at
  );

  insert into private.platform_listing_setting_change_requests (
    request_id, actor_user_id, requested_max_listing_images, changed, response
  ) values (
    p_client_request_id, v_actor, p_max_listing_images, v_changed, v_response
  );

  return v_response;
end;
$$;

revoke all on function public.admin_set_listing_image_limit(smallint, uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.admin_set_listing_image_limit(smallint, uuid) to authenticated;

create or replace function public.register_listing_image(
  p_seller_id uuid,
  p_listing_id uuid,
  p_image_id uuid,
  p_storage_path text,
  p_alt_text text,
  p_byte_size integer,
  p_width integer,
  p_height integer
)
returns smallint
language plpgsql
set search_path = ''
as $$
declare
  v_listing public.listings%rowtype;
  v_position smallint;
  v_max_listing_images smallint;
begin
  if p_seller_id is null
    or p_listing_id is null
    or p_image_id is null
    or p_storage_path is null
    or p_storage_path <> p_seller_id::text || '/' || p_listing_id::text || '/' || p_image_id::text || '.webp'
  then
    raise exception using errcode = '22023', message = 'invalid image metadata';
  end if;

  select listings.* into v_listing
  from public.listings as listings
  where listings.id = p_listing_id
    and listings.seller_id = p_seller_id
    and listings.status in ('draft', 'paused', 'rejected')
  for update;

  if not found then
    raise exception using errcode = '42501', message = 'editable listing required';
  end if;

  v_max_listing_images := private.lock_listing_image_limit_for_upload();

  select slots.position::smallint into v_position
  from pg_catalog.generate_series(0, v_max_listing_images - 1) as slots(position)
  where not exists (
    select 1 from public.listing_images as images
    where images.listing_id = p_listing_id
      and images.position = slots.position
  )
  order by slots.position
  limit 1;

  if not found then
    raise exception using errcode = '23514', message = 'listing image limit reached';
  end if;

  insert into public.listing_images (
    id, listing_id, storage_path, alt_text, position, byte_size, width, height
  ) values (
    p_image_id, p_listing_id, p_storage_path, p_alt_text, v_position,
    p_byte_size, p_width, p_height
  );

  return v_position;
end;
$$;

revoke all on function public.register_listing_image(uuid, uuid, uuid, text, text, integer, integer, integer)
  from public, anon, authenticated, service_role;
grant execute on function public.register_listing_image(uuid, uuid, uuid, text, text, integer, integer, integer)
  to service_role;
