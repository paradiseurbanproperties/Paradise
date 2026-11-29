begin;

create extension if not exists pgtap with schema extensions;
select plan(26);

select ok((select relrowsecurity from pg_catalog.pg_class where oid = 'public.favorites'::regclass),
  'favorites has row-level security enabled');
select ok(pg_catalog.to_regclass('public.favorites_user_created_at_idx') is not null,
  'the personal favorites page has an index for ownership and newest-first order');
select ok(pg_catalog.to_regclass('public.favorites_listing_created_at_idx') is not null,
  'the listing foreign key has an index for joins and deletion');
select ok(
  pg_catalog.has_table_privilege('authenticated', 'public.favorites', 'SELECT')
  and pg_catalog.has_table_privilege('authenticated', 'public.favorites', 'DELETE'),
  'authenticated users receive only the table operations needed to view and remove favorites');
select ok(
  pg_catalog.has_column_privilege('authenticated', 'public.favorites', 'listing_id', 'INSERT')
  and not pg_catalog.has_column_privilege('authenticated', 'public.favorites', 'user_id', 'INSERT')
  and not pg_catalog.has_column_privilege('authenticated', 'public.favorites', 'created_at', 'INSERT'),
  'the database derives favorite owner and creation timestamp');
select ok(not pg_catalog.has_table_privilege('authenticated', 'public.favorites', 'UPDATE'),
  'clients cannot rewrite favorite ownership or timestamps');
select ok(not pg_catalog.has_table_privilege('anon', 'public.favorites', 'SELECT'),
  'anonymous visitors cannot inspect personal favorites');
select ok(not pg_catalog.has_table_privilege('anon', 'public.favorites', 'INSERT'),
  'anonymous visitors cannot create favorites');
select is((select pg_catalog.count(*) from information_schema.columns where table_schema = 'public' and table_name = 'favorites' and column_name in ('title', 'price_mxn_minor', 'seller_id')), 0::bigint,
  'favorites do not duplicate listing snapshots or seller details');

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
  ('94000000-0000-4000-8000-000000000001', 'favorite-one@example.test', pg_catalog.now(), '{"username":"favorite_one","display_name":"Persona Favorita Uno","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('94000000-0000-4000-8000-000000000002', 'favorite-two@example.test', pg_catalog.now(), '{"username":"favorite_two","display_name":"Persona Favorita Dos","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}');

insert into public.listings (
  id, seller_id, category_id, title, description, physical_condition,
  circularity_type, price_mxn_minor, status
) values
  ('94100000-0000-4000-8000-000000000001', '94000000-0000-4000-8000-000000000001', (select id from public.categories where slug = 'tecnologia'), 'Artículo propio favorito', 'Descripción suficiente para una publicación activa propia.', 'good', 'reused', 1000, 'active'),
  ('94100000-0000-4000-8000-000000000002', '94000000-0000-4000-8000-000000000002', (select id from public.categories where slug = 'muebles'), 'Artículo favorito activo', 'Descripción suficiente para un artículo activo de otra cuenta.', 'good', 'restored', 2000, 'active'),
  ('94100000-0000-4000-8000-000000000003', '94000000-0000-4000-8000-000000000002', (select id from public.categories where slug = 'libros'), 'Artículo pendiente', 'Descripción suficiente para un artículo pendiente de revisión.', 'good', 'reused', 3000, 'pending_review'),
  ('94100000-0000-4000-8000-000000000004', '94000000-0000-4000-8000-000000000002', (select id from public.categories where slug = 'hogar'), 'Artículo pausado', 'Descripción suficiente para un artículo temporalmente pausado.', 'good', 'reused', 4000, 'paused');

set local role authenticated;
set local request.jwt.claim.sub = '94000000-0000-4000-8000-000000000001';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"94000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';

select lives_ok($$insert into public.favorites (listing_id) values ('94100000-0000-4000-8000-000000000002')$$,
  'a user can favorite an active listing from another seller');
select is((select user_id from public.favorites where listing_id = '94100000-0000-4000-8000-000000000002'), '94000000-0000-4000-8000-000000000001'::uuid,
  'the favorite owner comes from the authenticated session');
select ok((select created_at > '2000-01-01 UTC' from public.favorites where listing_id = '94100000-0000-4000-8000-000000000002'),
  'PostgreSQL assigns the favorite timestamp');
select is((select pg_catalog.count(*) from public.favorites), 1::bigint,
  'a user can read their own favorites');
select throws_ok($$insert into public.favorites (listing_id) values ('94100000-0000-4000-8000-000000000001')$$, '42501', null,
  'a user cannot favorite their own listing');
select throws_ok($$insert into public.favorites (listing_id) values ('94100000-0000-4000-8000-000000000003')$$, '42501', null,
  'a user cannot favorite a pending-review listing');
select throws_ok($$insert into public.favorites (listing_id) values ('94100000-0000-4000-8000-000000000004')$$, '42501', null,
  'a user cannot favorite a paused listing');
select throws_ok($$insert into public.favorites (listing_id) values ('94100000-0000-4000-8000-000000000002')$$, '23505', null,
  'the composite primary key prevents duplicate favorites');
select throws_ok($$update public.favorites set created_at = pg_catalog.now() where listing_id = '94100000-0000-4000-8000-000000000002'$$, '42501', null,
  'a client cannot mutate the favorite timestamp');

set local request.jwt.claim.sub = '94000000-0000-4000-8000-000000000002';
set local request.jwt.claims = '{"sub":"94000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}';
select is((select pg_catalog.count(*) from public.favorites), 0::bigint,
  'another user cannot read someone else’s favorites');
select is((select pg_catalog.count(*) from public.favorites where listing_id = '94100000-0000-4000-8000-000000000002'), 0::bigint,
  'another user cannot see the row even when they know its listing identifier');
select lives_ok($$insert into public.favorites (listing_id) values ('94100000-0000-4000-8000-000000000001')$$,
  'a second user can favorite the first user’s active listing');
select is((select pg_catalog.count(*) from public.favorites), 1::bigint,
  'the second user reads only their own favorite');
delete from public.favorites where listing_id = '94100000-0000-4000-8000-000000000002';
select is((select pg_catalog.count(*) from public.favorites), 1::bigint,
  'a delete cannot remove another account’s favorite');
delete from public.favorites where listing_id = '94100000-0000-4000-8000-000000000001';
select is((select pg_catalog.count(*) from public.favorites), 0::bigint,
  'a user can idempotently remove their own favorite');
delete from public.favorites where listing_id = '94100000-0000-4000-8000-000000000001';
select is((select pg_catalog.count(*) from public.favorites), 0::bigint,
  'removing an already-removed favorite remains successful and idempotent');

set local role service_role;
update public.listings set status = 'paused' where id = '94100000-0000-4000-8000-000000000002';
set local role authenticated;
set local request.jwt.claim.sub = '94000000-0000-4000-8000-000000000001';
set local request.jwt.claims = '{"sub":"94000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
select is((select pg_catalog.count(*) from public.favorites where listing_id = '94100000-0000-4000-8000-000000000002'), 1::bigint,
  'a favorite remains removable after its listing becomes unavailable');

select * from finish();
rollback;
