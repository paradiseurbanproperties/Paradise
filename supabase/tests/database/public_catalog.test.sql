begin;

create extension if not exists pgtap with schema extensions;
select plan(26);

select ok(pg_catalog.to_regclass('public.listings_active_search_document_idx') is not null,
  'active listings have a GIN index for full-text search');
select ok((select indpred is not null from pg_catalog.pg_index where indexrelid = 'public.listings_active_search_document_idx'::regclass),
  'the search index is partial and only indexes the active feed');
select ok((select reloptions @> array['security_invoker=true'] from pg_catalog.pg_class where oid = 'public.marketplace_listings'::regclass),
  'the public catalog view runs with caller privileges and underlying RLS');
select ok(
  pg_catalog.has_table_privilege('anon', 'public.marketplace_listings', 'SELECT')
  and pg_catalog.has_table_privilege('authenticated', 'public.marketplace_listings', 'SELECT')
  and pg_catalog.has_table_privilege('service_role', 'public.marketplace_listings', 'SELECT')
  and not pg_catalog.has_table_privilege('anon', 'public.marketplace_listings', 'INSERT'),
  'catalog access is read-only for public API roles');
select ok(
  (select prosecdef and proconfig @> array['search_path=""'] from pg_catalog.pg_proc where oid = 'public.is_public_listing_seller_verified(uuid)'::regprocedure)
  and pg_catalog.has_function_privilege('anon', 'public.is_public_listing_seller_verified(uuid)', 'EXECUTE')
  and pg_catalog.has_function_privilege('service_role', 'public.is_public_listing_seller_verified(uuid)', 'EXECUTE'),
  'the public verification signal is a narrowly scoped definer function');
select is(
  (select pg_catalog.count(*) from information_schema.columns
   where table_schema = 'public' and table_name = 'marketplace_listings'
     and column_name in ('email', 'seller_id', 'address', 'latitude', 'longitude', 'identity_document_path')),
  0::bigint,
  'the catalog view exposes no contact, owner identifier, precise address, coordinates, or identity-document path');
select is(
  (select attgenerated from pg_catalog.pg_attribute where attrelid = 'public.listings'::regclass and attname = 'search_document'),
  's',
  'the Spanish search vector is generated and cannot be client-authored');

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
  ('92000000-0000-4000-8000-000000000001', 'catalog-verified@example.test', pg_catalog.now(), '{"username":"catalog_verified","display_name":"Vendedora Verificada","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('92000000-0000-4000-8000-000000000002', 'catalog-pending@example.test', pg_catalog.now(), '{"username":"catalog_pending","display_name":"Vendedor Pendiente","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}');

insert into public.verification_requests (user_id, status, reviewed_at, closed_at) values
  ('92000000-0000-4000-8000-000000000001', 'approved', pg_catalog.now(), pg_catalog.now()),
  ('92000000-0000-4000-8000-000000000002', 'pending_review', null, null);

insert into public.listings (
  id, seller_id, category_id, title, description, physical_condition,
  circularity_type, price_mxn_minor, status, municipality, state
) values
  ('92100000-0000-4000-8000-000000000001', '92000000-0000-4000-8000-000000000001', (select id from public.categories where slug = 'tecnologia'), 'Lámpara recuperada', 'Lámpara reacondicionada con cable y pantalla en buen estado.', 'good', 'restored', 125050, 'active', 'Coyoacán', 'Ciudad de México'),
  ('92100000-0000-4000-8000-000000000002', '92000000-0000-4000-8000-000000000002', (select id from public.categories where slug = 'muebles'), 'Mesa reutilizada', 'Mesa firme de madera para comedor o espacio de trabajo.', 'fair', 'reused', 20000, 'active', 'Puebla', 'Puebla'),
  ('92100000-0000-4000-8000-000000000003', '92000000-0000-4000-8000-000000000001', (select id from public.categories where slug = 'libros'), 'Borrador de catálogo', 'Artículo de prueba que todavía espera la revisión correspondiente.', 'good', 'reused', 3000, 'pending_review', null, null),
  ('92100000-0000-4000-8000-000000000004', '92000000-0000-4000-8000-000000000001', (select id from public.categories where slug = 'hogar'), 'Artículo reservado', 'Artículo reservado que ya no debe salir en resultados disponibles.', 'good', 'reused', 4000, 'reserved', null, null),
  ('92100000-0000-4000-8000-000000000005', '92000000-0000-4000-8000-000000000002', (select id from public.categories where slug = 'ropa-accesorios'), 'Artículo vendido', 'Artículo vendido que ya no debe salir en resultados disponibles.', 'good', 'reused', 5000, 'sold', null, null),
  ('92100000-0000-4000-8000-000000000006', '92000000-0000-4000-8000-000000000001', (select id from public.categories where slug = 'otros'), 'Categoría retirada', 'Artículo de una categoría inactiva que no debe estar disponible.', 'good', 'reused', 6000, 'active', null, null);

insert into storage.objects (bucket_id, name, owner_id, metadata) values
  ('listing-images', '92000000-0000-4000-8000-000000000001/92100000-0000-4000-8000-000000000001/92200000-0000-4000-8000-000000000001.webp', '92000000-0000-4000-8000-000000000001', '{"mimetype":"image/webp","size":1024}');

insert into public.listing_images (id, listing_id, storage_path, position, byte_size, width, height) values
  ('92300000-0000-4000-8000-000000000001', '92100000-0000-4000-8000-000000000001', '92000000-0000-4000-8000-000000000001/92100000-0000-4000-8000-000000000001/92200000-0000-4000-8000-000000000001.webp', 0, 1024, 1200, 900);

update public.categories set is_active = false where slug = 'otros';

select ok((select search_document @@ pg_catalog.websearch_to_tsquery('spanish', 'lampara recuperada') from public.listings where id = '92100000-0000-4000-8000-000000000001'),
  'the indexed Spanish vector matches ordinary web-style search terms');
select ok(not pg_catalog.has_table_privilege('anon', 'private.account_controls', 'SELECT'),
  'the catalog does not expose private account state');

set local role anon;
set local request.jwt.claim.role = 'anon';
set local request.jwt.claims = '{"role":"anon"}';
select is((select pg_catalog.count(*) from public.marketplace_listings where id::text like '9210000%'), 2::bigint,
  'anonymous catalog results include only active listings in active categories');
select ok(exists (select 1 from public.marketplace_listings where id = '92100000-0000-4000-8000-000000000001'),
  'an active listing with an approved seller is visible');
select ok(exists (select 1 from public.marketplace_listings where id = '92100000-0000-4000-8000-000000000002'),
  'a seller without approved identity can still be viewed as a listing, without a verification badge');
select ok(not exists (select 1 from public.marketplace_listings where id = '92100000-0000-4000-8000-000000000003'),
  'pending-review listings are hidden from the catalog');
select ok(not exists (select 1 from public.marketplace_listings where id = '92100000-0000-4000-8000-000000000004'),
  'reserved listings are not included in available catalog results');
select ok(not exists (select 1 from public.marketplace_listings where id = '92100000-0000-4000-8000-000000000005'),
  'sold listings are not included in available catalog results');
select ok(not exists (select 1 from public.marketplace_listings where id = '92100000-0000-4000-8000-000000000006'),
  'listings in inactive categories are not included in public results');
select ok((select seller_verified from public.marketplace_listings where id = '92100000-0000-4000-8000-000000000001'),
  'public view exposes a boolean verification badge for an active listing');
select ok(not (select seller_verified from public.marketplace_listings where id = '92100000-0000-4000-8000-000000000002'),
  'public view does not expose pending verification details');
select is((select pg_catalog.count(*) from public.listing_images where listing_id = '92100000-0000-4000-8000-000000000001'), 1::bigint,
  'anonymous visitors can read only the visible listing image metadata');
select is((select pg_catalog.count(*) from storage.objects where bucket_id = 'listing-images' and name like '92000000-0000-4000-8000-000000000001/92100000-0000-4000-8000-000000000001/%'), 1::bigint,
  'anonymous visitors can sign only the object attached to the visible listing');
select ok(not pg_catalog.has_table_privilege('anon', 'public.verification_requests', 'SELECT'),
  'anonymous visitors cannot read identity-review records to obtain the badge');
select ok(not public.is_public_listing_seller_verified('92100000-0000-4000-8000-000000000003'),
  'the verification helper returns false for a non-public listing');
select ok(not public.is_public_listing_seller_verified('92100000-0000-4000-8000-000000000006'),
  'the direct verification helper does not reveal sellers from inactive categories');
select is((select pg_catalog.count(*) from public.marketplace_listings where search_document @@ pg_catalog.websearch_to_tsquery('spanish', 'lampara')), 1::bigint,
  'anonymous full-text search is handled by PostgreSQL Spanish text search');
select is((select pg_catalog.count(*) from information_schema.columns where table_schema = 'public' and table_name = 'marketplace_listings' and column_name = 'status'), 0::bigint,
  'the public catalog does not reveal internal moderation or transaction state');

set local role authenticated;
set local request.jwt.claim.sub = '92000000-0000-4000-8000-000000000001';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"92000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
select ok(exists (select 1 from public.marketplace_listings where id = '92100000-0000-4000-8000-000000000001'),
  'authenticated users can use the same public catalog view');

select * from finish();
rollback;
