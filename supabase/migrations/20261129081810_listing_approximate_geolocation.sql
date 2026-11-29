-- Fase 08: opt-in, coarse listing pickup zones and radius search.
create extension if not exists postgis with schema extensions;

create table private.listing_approximate_locations (
  listing_id uuid primary key references public.listings (id) on delete cascade,
  latitude numeric(4, 2) not null,
  longitude numeric(5, 2) not null,
  location extensions.geography(point, 4326) generated always as (
    extensions.st_setsrid(
      extensions.st_makepoint(longitude::double precision, latitude::double precision),
      4326
    )::extensions.geography
  ) stored,
  updated_at timestamptz not null default pg_catalog.now(),
  constraint listing_approximate_locations_latitude_range check (latitude between -90 and 90),
  constraint listing_approximate_locations_longitude_range check (longitude between -180 and 180)
);

create index listing_approximate_locations_gist_idx
  on private.listing_approximate_locations using gist (location);

alter table private.listing_approximate_locations enable row level security;
revoke all on table private.listing_approximate_locations from public, anon, authenticated, service_role;

create function public.set_my_listing_approximate_location(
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

  if not found or v_status <> 'active' then
    raise exception using errcode = '42501', message = 'active owned listing required';
  end if;

  insert into private.listing_approximate_locations (listing_id, latitude, longitude)
  values (
    p_listing_id,
    pg_catalog.round(p_latitude::numeric, 2),
    pg_catalog.round(p_longitude::numeric, 2)
  )
  on conflict (listing_id) do update
  set latitude = excluded.latitude,
      longitude = excluded.longitude,
      updated_at = pg_catalog.now();
end;
$$;

revoke all on function public.set_my_listing_approximate_location(uuid, double precision, double precision) from public, anon, authenticated, service_role;
grant execute on function public.set_my_listing_approximate_location(uuid, double precision, double precision) to authenticated;

create function public.get_my_listing_approximate_location(p_listing_id uuid)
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
    and listings.seller_id = (select auth.uid())
    and listings.status = 'active';
$$;

revoke all on function public.get_my_listing_approximate_location(uuid) from public, anon, authenticated, service_role;
grant execute on function public.get_my_listing_approximate_location(uuid) to authenticated;

create function public.clear_my_listing_approximate_location(p_listing_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception using errcode = '28000', message = 'authentication required';
  end if;

  delete from private.listing_approximate_locations as locations
  using public.listings as listings
  where locations.listing_id = p_listing_id
    and listings.id = locations.listing_id
    and listings.seller_id = (select auth.uid());
end;
$$;

revoke all on function public.clear_my_listing_approximate_location(uuid) from public, anon, authenticated, service_role;
grant execute on function public.clear_my_listing_approximate_location(uuid) to authenticated;

create function public.search_marketplace_nearby(
  p_latitude double precision,
  p_longitude double precision,
  p_radius_km integer,
  p_query text default null,
  p_category_id uuid default null,
  p_min_price_mxn_minor bigint default null,
  p_max_price_mxn_minor bigint default null,
  p_condition text default null,
  p_circularity_type text default null,
  p_verified_only boolean default false,
  p_municipality text default null,
  p_state text default null,
  p_published_from timestamptz default null,
  p_published_to timestamptz default null,
  p_sort text default 'newest',
  p_page integer default 1
)
returns table (listing_id uuid, distance_km integer, total_count bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_center extensions.geography(point, 4326);
begin
  if p_latitude is null or p_latitude not between -90 and 90
    or p_latitude <> pg_catalog.round(p_latitude::numeric, 2)::double precision
    or p_longitude is null or p_longitude not between -180 and 180
    or p_longitude <> pg_catalog.round(p_longitude::numeric, 2)::double precision
  then
    raise exception using errcode = '22023', message = 'coordinates must be rounded to two decimals';
  end if;
  if p_radius_km is null or p_radius_km not in (1, 5, 10, 25, 50) then
    raise exception using errcode = '22023', message = 'unsupported search radius';
  end if;
  if p_query is not null and pg_catalog.char_length(pg_catalog.btrim(p_query)) > 100 then
    raise exception using errcode = '22023', message = 'search query is too long';
  end if;
  if p_min_price_mxn_minor is not null and p_min_price_mxn_minor not between 0 and 999999999999
    or p_max_price_mxn_minor is not null and p_max_price_mxn_minor not between 0 and 999999999999
    or p_min_price_mxn_minor is not null and p_max_price_mxn_minor is not null
      and p_min_price_mxn_minor > p_max_price_mxn_minor
  then
    raise exception using errcode = '22023', message = 'invalid price range';
  end if;
  if p_condition is not null and p_condition not in ('new', 'like_new', 'good', 'fair', 'for_parts')
    or p_circularity_type is not null and p_circularity_type not in ('reused', 'restored', 'refurbished', 'recycled_material', 'reusable_material')
  then
    raise exception using errcode = '22023', message = 'invalid listing filter';
  end if;
  if p_municipality is not null and pg_catalog.char_length(pg_catalog.btrim(p_municipality)) > 120
    or p_state is not null and pg_catalog.char_length(pg_catalog.btrim(p_state)) > 120
  then
    raise exception using errcode = '22023', message = 'location filter is too long';
  end if;
  if p_published_from is not null and p_published_to is not null and p_published_from >= p_published_to then
    raise exception using errcode = '22023', message = 'invalid publication date range';
  end if;
  if p_sort is null or p_sort not in ('newest', 'price_asc', 'price_desc')
    or p_page is null or p_page not between 1 and 100 or p_verified_only is null
  then
    raise exception using errcode = '22023', message = 'invalid ordering or page';
  end if;

  v_center := extensions.st_setsrid(
    extensions.st_makepoint(p_longitude, p_latitude),
    4326
  )::extensions.geography;

  return query
  with matches as (
    select
      listings.id,
      listings.price_mxn_minor,
      listings.created_at,
      extensions.st_distance(locations.location, v_center) as distance_meters
    from public.listings as listings
    join public.categories as categories on categories.id = listings.category_id
    join private.listing_approximate_locations as locations on locations.listing_id = listings.id
    where listings.status = 'active'
      and categories.is_active
      and extensions.st_dwithin(locations.location, v_center, p_radius_km * 1000)
      and (
        nullif(pg_catalog.btrim(p_query), '') is null
        or listings.search_document @@ pg_catalog.websearch_to_tsquery('spanish', pg_catalog.btrim(p_query))
      )
      and (p_category_id is null or listings.category_id = p_category_id)
      and (p_min_price_mxn_minor is null or listings.price_mxn_minor >= p_min_price_mxn_minor)
      and (p_max_price_mxn_minor is null or listings.price_mxn_minor <= p_max_price_mxn_minor)
      and (p_condition is null or listings.physical_condition = p_condition)
      and (p_circularity_type is null or listings.circularity_type = p_circularity_type)
      and (not p_verified_only or public.is_public_listing_seller_verified(listings.id))
      and (p_municipality is null or listings.municipality = pg_catalog.btrim(p_municipality))
      and (p_state is null or listings.state = pg_catalog.btrim(p_state))
      and (p_published_from is null or listings.created_at >= p_published_from)
      and (p_published_to is null or listings.created_at < p_published_to)
  )
  select
    matches.id,
    pg_catalog.round(matches.distance_meters / 1000.0)::integer,
    pg_catalog.count(*) over ()
  from matches
  order by
    case when p_sort = 'price_asc' then matches.price_mxn_minor end asc,
    case when p_sort = 'price_desc' then matches.price_mxn_minor end desc,
    case when p_sort = 'newest' then matches.created_at end desc,
    matches.distance_meters asc,
    matches.id asc
  offset ((p_page - 1) * 24)
  limit 24;
end;
$$;

revoke all on function public.search_marketplace_nearby(
  double precision, double precision, integer, text, uuid, bigint, bigint, text, text, boolean,
  text, text, timestamptz, timestamptz, text, integer
) from public, anon, authenticated, service_role;
grant execute on function public.search_marketplace_nearby(
  double precision, double precision, integer, text, uuid, bigint, bigint, text, text, boolean,
  text, text, timestamptz, timestamptz, text, integer
) to anon, authenticated;

create function private.delete_inactive_listing_approximate_location()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status <> 'active' then
    delete from private.listing_approximate_locations as locations
    where locations.listing_id = new.id;
  end if;
  return new;
end;
$$;

revoke all on function private.delete_inactive_listing_approximate_location() from public, anon, authenticated, service_role;

create trigger listings_delete_inactive_approximate_location
after update of status on public.listings
for each row
execute function private.delete_inactive_listing_approximate_location();
