-- Approximate public maps, while keeping coordinates coarse and private at rest.

alter table private.listing_approximate_locations
  add column is_reference_location boolean not null default false;

create or replace function public.set_my_listing_approximate_location(
  p_listing_id uuid,
  p_latitude double precision,
  p_longitude double precision
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status text;
begin
  if auth.uid() is null then
    raise exception using errcode = '28000', message = 'authentication required';
  end if;
  if p_listing_id is null
    or p_latitude is null or p_latitude not between -90 and 90
    or p_longitude is null or p_longitude not between -180 and 180
  then
    raise exception using errcode = '22023', message = 'invalid approximate location';
  end if;

  select listings.status into v_status
  from public.listings as listings
  where listings.id = p_listing_id
    and listings.seller_id = (select auth.uid())
  for update;

  if not found or v_status not in ('draft', 'pending_review', 'active', 'paused', 'rejected') then
    raise exception using errcode = '42501', message = 'editable owned listing required';
  end if;

  insert into private.listing_approximate_locations (listing_id, latitude, longitude, is_reference_location)
  values (
    p_listing_id,
    pg_catalog.round(p_latitude::numeric, 2),
    pg_catalog.round(p_longitude::numeric, 2),
    false
  )
  on conflict (listing_id) do update
  set latitude = excluded.latitude,
      longitude = excluded.longitude,
      is_reference_location = false,
      updated_at = pg_catalog.now();
end;
$$;

revoke all on function public.set_my_listing_approximate_location(uuid, double precision, double precision)
  from public, anon, authenticated, service_role;
grant execute on function public.set_my_listing_approximate_location(uuid, double precision, double precision)
  to authenticated;

create or replace function public.get_my_listing_approximate_location(p_listing_id uuid)
returns table (latitude numeric, longitude numeric)
language sql
stable
security definer
set search_path = ''
as $$
  select locations.latitude, locations.longitude
  from private.listing_approximate_locations as locations
  join public.listings as listings on listings.id = locations.listing_id
  where listings.id = p_listing_id
    and listings.seller_id = (select auth.uid());
$$;

revoke all on function public.get_my_listing_approximate_location(uuid) from public, anon, authenticated, service_role;
grant execute on function public.get_my_listing_approximate_location(uuid) to authenticated;

create function public.get_public_listing_approximate_location(p_listing_id uuid)
returns table (latitude numeric, longitude numeric, is_reference_location boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select locations.latitude, locations.longitude, locations.is_reference_location
  from private.listing_approximate_locations as locations
  join public.listings as listings on listings.id = locations.listing_id
  join public.categories as categories on categories.id = listings.category_id
  where listings.id = p_listing_id
    and listings.status = 'active'
    and categories.is_active;
$$;

revoke all on function public.get_public_listing_approximate_location(uuid) from public, anon, authenticated, service_role;
grant execute on function public.get_public_listing_approximate_location(uuid) to anon, authenticated;

create or replace function private.delete_inactive_listing_approximate_location()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status not in ('draft', 'pending_review', 'active') then
    delete from private.listing_approximate_locations as locations
    where locations.listing_id = new.id;
  end if;
  return new;
end;
$$;

revoke all on function private.delete_inactive_listing_approximate_location() from public, anon, authenticated, service_role;

-- Existing active listings use one clearly disclosed public reference point in CDMX.
insert into private.listing_approximate_locations (
  listing_id,
  latitude,
  longitude,
  is_reference_location
)
select listings.id, 19.43, -99.13, true
from public.listings as listings
where listings.status = 'active'
on conflict (listing_id) do update
set latitude = excluded.latitude,
    longitude = excluded.longitude,
    is_reference_location = true,
    updated_at = pg_catalog.now();
