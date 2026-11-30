-- Fase 13: conservar la función aplicada con el mismo contrato sin variables de lint extra.

create or replace function public.admin_set_listing_image_limit(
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

  perform 1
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
