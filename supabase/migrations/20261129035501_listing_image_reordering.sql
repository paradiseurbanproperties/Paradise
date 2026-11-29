alter table public.listing_images
  drop constraint listing_images_listing_position_unique;

alter table public.listing_images
  add constraint listing_images_listing_position_unique
  unique (listing_id, position)
  deferrable initially deferred;

create function public.register_listing_image(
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

  select slots.position::smallint into v_position
  from pg_catalog.generate_series(0, 9) as slots(position)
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

create function public.reorder_listing_images(
  p_seller_id uuid,
  p_listing_id uuid,
  p_image_ids uuid[]
)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_listing_count bigint;
  v_image_count bigint;
  v_listing public.listings%rowtype;
begin
  if p_listing_id is null or p_image_ids is null or pg_catalog.cardinality(p_image_ids) > 10 then
    raise exception using errcode = '22023', message = 'invalid image order';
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

  if pg_catalog.cardinality(p_image_ids) <> (
    select pg_catalog.count(distinct image_id)
    from pg_catalog.unnest(p_image_ids) as submitted(image_id)
  ) then
    raise exception using errcode = '22023', message = 'duplicate image id';
  end if;

  select pg_catalog.count(*)
  into v_listing_count
  from public.listing_images as images
  where images.listing_id = p_listing_id;

  select pg_catalog.count(*)
  into v_image_count
  from public.listing_images as images
  where images.listing_id = p_listing_id
    and images.id = any (p_image_ids);

  if v_listing_count <> pg_catalog.cardinality(p_image_ids)
    or v_image_count <> pg_catalog.cardinality(p_image_ids)
  then
    raise exception using errcode = '22023', message = 'image set mismatch';
  end if;

  update public.listing_images as images
  set position = (submitted.ordinality - 1)::smallint
  from pg_catalog.unnest(p_image_ids) with ordinality as submitted(image_id, ordinality)
  where images.listing_id = p_listing_id
    and images.id = submitted.image_id;
end;
$$;

create function public.delete_listing_image_metadata(
  p_seller_id uuid,
  p_listing_id uuid,
  p_image_id uuid
)
returns text
language plpgsql
set search_path = ''
as $$
declare
  v_listing public.listings%rowtype;
  v_storage_path text;
begin
  select listings.* into v_listing
  from public.listings as listings
  where listings.id = p_listing_id
    and listings.seller_id = p_seller_id
    and listings.status in ('draft', 'paused', 'rejected')
  for update;

  if not found then
    raise exception using errcode = '42501', message = 'editable listing required';
  end if;

  delete from public.listing_images as images
  where images.id = p_image_id and images.listing_id = p_listing_id
  returning images.storage_path into v_storage_path;

  if v_storage_path is null then
    raise exception using errcode = '42501', message = 'listing image unavailable';
  end if;

  return v_storage_path;
end;
$$;

revoke all on function public.register_listing_image(uuid, uuid, uuid, text, text, integer, integer, integer) from public, anon, authenticated, service_role;
revoke all on function public.reorder_listing_images(uuid, uuid, uuid[]) from public, anon, authenticated, service_role;
revoke all on function public.delete_listing_image_metadata(uuid, uuid, uuid) from public, anon, authenticated, service_role;
grant execute on function public.register_listing_image(uuid, uuid, uuid, text, text, integer, integer, integer) to service_role;
grant execute on function public.reorder_listing_images(uuid, uuid, uuid[]) to service_role;
grant execute on function public.delete_listing_image_metadata(uuid, uuid, uuid) to service_role;
