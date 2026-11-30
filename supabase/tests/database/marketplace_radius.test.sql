begin;

create extension if not exists pgtap with schema extensions;
select plan(27);

select ok(exists (select 1 from pg_catalog.pg_extension where extname = 'postgis'),
  'PostGIS is installed for geospatial search');
select ok((select relrowsecurity from pg_catalog.pg_class where oid = 'private.listing_approximate_locations'::regclass),
  'approximate listing locations have RLS enabled');
select ok(
  not pg_catalog.has_schema_privilege('anon', 'private', 'USAGE')
  and not pg_catalog.has_schema_privilege('authenticated', 'private', 'USAGE')
  and not pg_catalog.has_table_privilege('anon', 'private.listing_approximate_locations', 'SELECT')
  and not pg_catalog.has_table_privilege('authenticated', 'private.listing_approximate_locations', 'SELECT')
  and not pg_catalog.has_table_privilege('service_role', 'private.listing_approximate_locations', 'SELECT'),
  'the coordinate table is not reachable through any API role');
select ok((
  select index_row.indisvalid and index_row.indisready
  from pg_catalog.pg_index as index_row
  where index_row.indexrelid = 'private.listing_approximate_locations_gist_idx'::regclass
), 'approximate locations have a valid GiST index');
select ok(
  (select prosecdef and proconfig @> array['search_path=""'] from pg_catalog.pg_proc where oid = 'public.search_marketplace_nearby(double precision,double precision,integer,text,uuid,bigint,bigint,text,text,boolean,text,text,timestamptz,timestamptz,text,integer)'::regprocedure)
  and pg_catalog.has_function_privilege('anon', 'public.search_marketplace_nearby(double precision,double precision,integer,text,uuid,bigint,bigint,text,text,boolean,text,text,timestamptz,timestamptz,text,integer)', 'EXECUTE')
  and pg_catalog.has_function_privilege('authenticated', 'public.search_marketplace_nearby(double precision,double precision,integer,text,uuid,bigint,bigint,text,text,boolean,text,text,timestamptz,timestamptz,text,integer)', 'EXECUTE'),
  'the public search RPC is narrowly granted with an empty search_path');
select ok(not pg_catalog.has_function_privilege('anon', 'public.set_my_listing_approximate_location(uuid,double precision,double precision)', 'EXECUTE')
  and pg_catalog.has_function_privilege('authenticated', 'public.set_my_listing_approximate_location(uuid,double precision,double precision)', 'EXECUTE'),
  'only authenticated users can manage their listing location');
select ok(pg_catalog.pg_get_function_result('public.search_marketplace_nearby(double precision,double precision,integer,text,uuid,bigint,bigint,text,text,boolean,text,text,timestamptz,timestamptz,text,integer)'::regprocedure) !~* '(latitude|longitude|location)',
  'the nearby search result does not contain coordinates');
select is((select pg_catalog.count(*) from information_schema.columns
  where table_schema = 'public' and table_name = 'marketplace_listings'
    and column_name in ('latitude', 'longitude', 'location')), 0::bigint,
  'the public catalog view exposes no coordinates');

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
  ('96000000-0000-4000-8000-000000000001', 'radius-seller@example.test', pg_catalog.now(), '{"username":"radius_seller","display_name":"Vendedora de prueba","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('96000000-0000-4000-8000-000000000002', 'radius-other@example.test', pg_catalog.now(), '{"username":"radius_other","display_name":"Vendedor de prueba","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}');

insert into public.listings (
  id, seller_id, category_id, title, description, physical_condition,
  circularity_type, price_mxn_minor, status, municipality, state
) values
  ('96100000-0000-4000-8000-000000000001', '96000000-0000-4000-8000-000000000001', (select id from public.categories where slug = 'libros'), 'Libro circular cercano', 'Libro reutilizado para comprobar una búsqueda aproximada en el catálogo.', 'good', 'reused', 25000, 'active', 'Coyoacán', 'Ciudad de México'),
  ('96100000-0000-4000-8000-000000000002', '96000000-0000-4000-8000-000000000002', (select id from public.categories where slug = 'muebles'), 'Silla restaurada cercana', 'Silla restaurada para comprobar otra distancia y filtros combinados.', 'fair', 'restored', 50000, 'active', 'Coyoacán', 'Ciudad de México');

insert into private.listing_approximate_locations (listing_id, latitude, longitude) values
  ('96100000-0000-4000-8000-000000000001', 19.43, -99.13),
  ('96100000-0000-4000-8000-000000000002', 19.50, -99.13);

set local role anon;
set local request.jwt.claim.role = 'anon';
set local request.jwt.claims = '{"role":"anon"}';
select is((select pg_catalog.count(*) from public.search_marketplace_nearby(19.43, -99.13, 5)), 1::bigint,
  'a five-kilometer search includes only the nearby active listing');
select ok(exists (
  select 1 from public.search_marketplace_nearby(19.43, -99.13, 5)
  where listing_id = '96100000-0000-4000-8000-000000000001' and distance_km = 0
), 'distance is returned as a coarse whole-kilometer value');
select is((select pg_catalog.count(*) from public.search_marketplace_nearby(19.43, -99.13, 10)), 2::bigint,
  'a larger radius includes another active location');
select is((select pg_catalog.count(*) from public.search_marketplace_nearby(
  19.43, -99.13, 10, 'libro', null, 20000, 30000, 'good', 'reused'
)), 1::bigint, 'text, price, condition, and circularity filters combine with radius');
select throws_ok($$select * from public.search_marketplace_nearby(19.431, -99.13, 5)$$,
  '22023', null, 'anonymous nearby search rejects overly precise coordinates');
select throws_ok($$select * from public.search_marketplace_nearby(19.43, -99.13, 2)$$,
  '22023', null, 'anonymous nearby search rejects unsupported radius values');
select throws_ok($$select * from public.search_marketplace_nearby(19.43, -99.13, 5, p_page => 101)$$,
  '22023', null, 'anonymous nearby search rejects pages beyond the public limit');

set local role authenticated;
set local request.jwt.claim.sub = '96000000-0000-4000-8000-000000000001';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"96000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
select is((select pg_catalog.count(*) from public.get_my_listing_approximate_location('96100000-0000-4000-8000-000000000001')), 1::bigint,
  'a seller can retrieve only their own active listing zone');
select is((select pg_catalog.count(*) from public.get_my_listing_approximate_location('96100000-0000-4000-8000-000000000002')), 0::bigint,
  'a seller cannot retrieve another account’s listing zone');
select throws_ok($$select public.set_my_listing_approximate_location('96100000-0000-4000-8000-000000000002', 19.43, -99.13)$$,
  '42501', null, 'a seller cannot set another account’s location');
select lives_ok($$select public.set_my_listing_approximate_location('96100000-0000-4000-8000-000000000001', 19.436, -99.126)$$,
  'the owner can update an active listing zone');
select is((select latitude from public.get_my_listing_approximate_location('96100000-0000-4000-8000-000000000001')), 19.44::numeric,
  'the database rounds stored latitude to two decimals');
select is((select longitude from public.get_my_listing_approximate_location('96100000-0000-4000-8000-000000000001')), -99.13::numeric,
  'the database rounds stored longitude to two decimals');
select lives_ok($$select public.clear_my_listing_approximate_location('96100000-0000-4000-8000-000000000001')$$,
  'the owner can remove their approximate listing zone');
select is((select pg_catalog.count(*) from public.get_my_listing_approximate_location('96100000-0000-4000-8000-000000000001')), 0::bigint,
  'removed coordinates are no longer available to the seller');
select lives_ok($$select public.set_my_listing_approximate_location('96100000-0000-4000-8000-000000000001', 19.43, -99.13)$$,
  'the owner can set a zone before pausing a listing');
select is(public.transition_listing('96100000-0000-4000-8000-000000000001', 'pause'), 'paused',
  'the owner can pause their active listing');

reset role;
select is((select pg_catalog.count(*) from private.listing_approximate_locations where listing_id = '96100000-0000-4000-8000-000000000001'), 0::bigint,
  'pausing a listing deletes its approximate location');
select is((select pg_catalog.count(*) from public.search_marketplace_nearby(19.43, -99.13, 5)), 0::bigint,
  'paused listings disappear from nearby results');

select * from finish();
rollback;
