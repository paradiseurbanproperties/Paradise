begin;

create extension if not exists pgtap with schema extensions;
select plan(31);

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
  ('20000000-0000-4000-8000-000000000001', 'storage-user-1@example.test', pg_catalog.now(), '{"username":"storage_user_1","display_name":"Storage Uno","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('20000000-0000-4000-8000-000000000002', 'storage-user-2@example.test', pg_catalog.now(), '{"username":"storage_user_2","display_name":"Storage Dos","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}');

insert into public.listings (
  id, seller_id, category_id, title, description, physical_condition,
  circularity_type, price_mxn_minor, status
) values
  ('21000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', (select id from public.categories where slug = 'tecnologia'), 'Artículo visible', 'Descripción de prueba suficiente para el artículo público.', 'good', 'reused', 10000, 'active'),
  ('21000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002', (select id from public.categories where slug = 'libros'), 'Artículo borrador', 'Descripción de prueba suficiente para un artículo privado.', 'fair', 'reused', 5000, 'draft');

insert into storage.objects (bucket_id, name, owner_id, metadata) values
  ('avatars', '20000000-0000-4000-8000-000000000001/current.webp', '20000000-0000-4000-8000-000000000001', '{"mimetype":"image/webp","size":10}'),
  ('avatars', '20000000-0000-4000-8000-000000000002/current.webp', '20000000-0000-4000-8000-000000000002', '{"mimetype":"image/webp","size":10}'),
  ('listing-images', '20000000-0000-4000-8000-000000000001/21000000-0000-4000-8000-000000000001/22000000-0000-4000-8000-000000000001.webp', '20000000-0000-4000-8000-000000000001', '{"mimetype":"image/webp","size":10}'),
  ('listing-images', '20000000-0000-4000-8000-000000000002/21000000-0000-4000-8000-000000000002/22000000-0000-4000-8000-000000000002.webp', '20000000-0000-4000-8000-000000000002', '{"mimetype":"image/webp","size":10}'),
  ('identity-documents', '20000000-0000-4000-8000-000000000001/23000000-0000-4000-8000-000000000001.jpg', '20000000-0000-4000-8000-000000000001', '{"mimetype":"image/jpeg","size":10}'),
  ('identity-documents', '20000000-0000-4000-8000-000000000002/23000000-0000-4000-8000-000000000002.jpg', '20000000-0000-4000-8000-000000000002', '{"mimetype":"image/jpeg","size":10}');

insert into public.listing_images (id, listing_id, storage_path, position, byte_size, width, height) values
  ('24000000-0000-4000-8000-000000000001', '21000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001/21000000-0000-4000-8000-000000000001/22000000-0000-4000-8000-000000000001.webp', 0, 10, 100, 100),
  ('24000000-0000-4000-8000-000000000002', '21000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002/21000000-0000-4000-8000-000000000002/22000000-0000-4000-8000-000000000002.webp', 0, 10, 100, 100);

select is((select public from storage.buckets where id = 'avatars'), true, 'avatars are publicly readable');
select is((select public from storage.buckets where id = 'listing-images'), false, 'listing images remain in a private bucket');
select is((select public from storage.buckets where id = 'identity-documents'), false, 'identity documents remain private');
select is((select file_size_limit from storage.buckets where id = 'avatars'), 2097152::bigint, 'avatar uploads are limited to 2 MiB');
select is((select file_size_limit from storage.buckets where id = 'listing-images'), 4194304::bigint, 'listing image outputs are limited to 4 MiB');
select is((select file_size_limit from storage.buckets where id = 'identity-documents'), 4194304::bigint, 'identity documents are limited to 4 MiB');
select is((select allowed_mime_types from storage.buckets where id = 'avatars'), array['image/jpeg', 'image/png', 'image/webp']::text[], 'avatars accept supported image MIME types');
select is((select allowed_mime_types from storage.buckets where id = 'listing-images'), array['image/webp']::text[], 'listing images accept server-reencoded WebP only');
select ok(exists (select 1 from pg_catalog.pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'Users manage own avatars' and cmd = 'ALL'), 'avatar operations are scoped by owner policy');
select ok(not exists (select 1 from pg_catalog.pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'Users manage own listing image staging files'), 'direct listing-image write policy is removed');
select ok(exists (select 1 from pg_catalog.pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'Read only owned or visible listing images' and cmd = 'SELECT'), 'listing-image reads are limited to owners and visible products');
select ok(not exists (select 1 from pg_catalog.pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'Users read own identity documents' and cmd = 'SELECT'), 'identity document reads use the audited server proxy');
select ok(not exists (select 1 from pg_catalog.pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'Users upload own identity documents' and cmd = 'INSERT'), 'identity document uploads use the validated server handler');
select ok(not exists (select 1 from pg_catalog.pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname in ('Users read own identity documents', 'Users upload own identity documents') and cmd in ('UPDATE', 'DELETE', 'ALL')), 'identity documents have no direct update or delete policy');

set local role anon;
set local request.jwt.claim.role = 'anon';
select is((select pg_catalog.count(*) from public.listings), 1::bigint, 'anonymous visitors see active listings only');
select is((select pg_catalog.count(*) from public.listing_images), 1::bigint, 'anonymous visitors see only image metadata for active listings');
select is((select pg_catalog.count(*) from storage.objects where bucket_id = 'listing-images'), 1::bigint, 'anonymous visitors can fetch only linked active listing images');

set local role authenticated;
set local request.jwt.claim.sub = '20000000-0000-4000-8000-000000000001';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"20000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
select is((select pg_catalog.count(*) from storage.objects where bucket_id = 'avatars'), 1::bigint, 'a user can read only their own avatar metadata');
select is((select pg_catalog.count(*) from storage.objects where bucket_id = 'listing-images'), 1::bigint, 'seller can read their own image and active images');
select is((select pg_catalog.count(*) from storage.objects where bucket_id = 'identity-documents'), 0::bigint, 'a user cannot read identity object metadata through Storage');
select lives_ok($$insert into storage.objects (bucket_id, name, owner_id, metadata) values ('avatars', '20000000-0000-4000-8000-000000000001/new.webp', '20000000-0000-4000-8000-000000000001', '{"mimetype":"image/webp","size":10}')$$, 'a user can add an avatar inside their folder');
select throws_ok($$insert into storage.objects (bucket_id, name, owner_id, metadata) values ('avatars', '20000000-0000-4000-8000-000000000002/forbidden.webp', '20000000-0000-4000-8000-000000000001', '{"mimetype":"image/webp","size":10}')$$, '42501', null, 'a user cannot add an avatar in another folder');
select throws_ok($$insert into public.listing_images (listing_id, storage_path, position, byte_size, width, height) values ('21000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001/21000000-0000-4000-8000-000000000001/22000000-0000-4000-8000-000000000003.webp', 1, 10, 100, 100)$$, '42501', null, 'listing-image metadata writes require the server handler');
select throws_ok($$insert into storage.objects (bucket_id, name, owner_id, metadata) values ('listing-images', '20000000-0000-4000-8000-000000000001/21000000-0000-4000-8000-000000000001/22000000-0000-4000-8000-000000000003.webp', '20000000-0000-4000-8000-000000000001', '{"mimetype":"image/webp","size":10}')$$, '42501', null, 'users cannot upload unvalidated product bytes directly');
select throws_ok($$insert into storage.objects (bucket_id, name, owner_id, metadata) values ('listing-images', '20000000-0000-4000-8000-000000000002/21000000-0000-4000-8000-000000000002/22000000-0000-4000-8000-000000000003.webp', '20000000-0000-4000-8000-000000000001', '{"mimetype":"image/webp","size":10}')$$, '42501', null, 'users cannot upload product bytes into another listing folder');
select throws_ok($$delete from storage.objects where bucket_id = 'listing-images' and name = '20000000-0000-4000-8000-000000000001/21000000-0000-4000-8000-000000000001/22000000-0000-4000-8000-000000000001.webp'$$, '42501', 'Direct deletion from storage tables is not allowed. Use the Storage API instead.', 'Storage protects product object metadata from direct SQL deletion');
select is((select pg_catalog.count(*) from storage.objects where bucket_id = 'listing-images'), 1::bigint, 'product object remains after a direct deletion attempt');
select throws_ok($$insert into storage.objects (bucket_id, name, owner_id, metadata) values ('identity-documents', '20000000-0000-4000-8000-000000000001/new.jpg', '20000000-0000-4000-8000-000000000001', '{"mimetype":"image/jpeg","size":10}')$$, '42501', null, 'a user cannot upload identity objects directly');
select throws_ok($$insert into storage.objects (bucket_id, name, owner_id, metadata) values ('identity-documents', '20000000-0000-4000-8000-000000000002/forbidden.jpg', '20000000-0000-4000-8000-000000000001', '{"mimetype":"image/jpeg","size":10}')$$, '42501', null, 'a user cannot upload identity objects to another folder');

set local request.jwt.claim.sub = '20000000-0000-4000-8000-000000000002';
set local request.jwt.claims = '{"sub":"20000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}';
select is((select pg_catalog.count(*) from public.listing_images), 2::bigint, 'seller sees public and own draft image metadata');
select is((select pg_catalog.count(*) from storage.objects where bucket_id = 'listing-images'), 2::bigint, 'seller can fetch public and own draft product images');

select * from finish();
rollback;
