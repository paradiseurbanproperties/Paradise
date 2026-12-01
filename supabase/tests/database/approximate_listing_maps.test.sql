begin;

select no_plan();

select ok((select relrowsecurity from pg_catalog.pg_class where oid = 'private.listing_approximate_locations'::regclass), 'approximate locations remain protected by RLS');
select ok(not has_table_privilege('anon', 'private.listing_approximate_locations', 'SELECT'), 'anonymous users cannot query stored coordinates');
select ok(has_function_privilege('anon', 'public.get_public_listing_approximate_location(uuid)', 'EXECUTE'), 'public map RPC is callable for active listings');
select ok(not has_function_privilege('service_role', 'public.get_public_listing_approximate_location(uuid)', 'EXECUTE'), 'service role does not receive the public map RPC by default');
select is(
  (select count(*)::integer from public.get_public_listing_approximate_location(
    (select listings.id from public.listings as listings where listings.status = 'active' order by listings.id limit 1)
  )),
  (select case when exists (select 1 from public.listings where status = 'active') then 1 else 0 end),
  'public map RPC returns a point only for an active listing'
);
select is(
  (select count(*)::integer from public.get_public_listing_approximate_location(
    (select listings.id from public.listings as listings where listings.status <> 'active' order by listings.id limit 1)
  )),
  0,
  'public map RPC hides non-active listings'
);
select ok(not exists (
  select 1 from public.get_public_listing_approximate_location(
    (select listings.id from public.listings as listings where listings.status = 'active' order by listings.id limit 1)
  ) as location
  where location.latitude <> pg_catalog.round(location.latitude, 2)
    or location.longitude <> pg_catalog.round(location.longitude, 2)
), 'the map RPC exposes only coordinates rounded to two decimals');
select ok(not exists (
  select 1 from private.listing_approximate_locations as locations
  where locations.is_reference_location
    and (locations.latitude <> 19.43 or locations.longitude <> -99.13)
), 'legacy reference points use the requested CDMX location');

select * from finish();

rollback;
