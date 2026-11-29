begin;

create extension if not exists pgtap with schema extensions;
select plan(21);

insert into auth.users (id, email, raw_user_meta_data) values
  ('20000000-0000-4000-8000-000000000001', 'storage-user-1@example.test', '{"username":"storage_user_1","display_name":"Storage Uno","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('20000000-0000-4000-8000-000000000002', 'storage-user-2@example.test', '{"username":"storage_user_2","display_name":"Storage Dos","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}');

insert into storage.objects (bucket_id, name, owner_id, metadata) values
  ('avatars', '20000000-0000-4000-8000-000000000001/current.webp', '20000000-0000-4000-8000-000000000001', '{"mimetype":"image/webp","size":10}'),
  ('avatars', '20000000-0000-4000-8000-000000000002/current.webp', '20000000-0000-4000-8000-000000000002', '{"mimetype":"image/webp","size":10}'),
  ('listing-images', '20000000-0000-4000-8000-000000000001/draft.webp', '20000000-0000-4000-8000-000000000001', '{"mimetype":"image/webp","size":10}'),
  ('listing-images', '20000000-0000-4000-8000-000000000002/draft.webp', '20000000-0000-4000-8000-000000000002', '{"mimetype":"image/webp","size":10}'),
  ('identity-documents', '20000000-0000-4000-8000-000000000001/identity.png', '20000000-0000-4000-8000-000000000001', '{"mimetype":"image/png","size":10}'),
  ('identity-documents', '20000000-0000-4000-8000-000000000002/identity.png', '20000000-0000-4000-8000-000000000002', '{"mimetype":"image/png","size":10}');

select is((select public from storage.buckets where id = 'avatars'), true,
  'avatars are publicly readable');
select is((select public from storage.buckets where id = 'listing-images'), false,
  'listing images remain private until listing visibility is enforced');
select is((select public from storage.buckets where id = 'identity-documents'), false,
  'identity documents remain private');
select is((select file_size_limit from storage.buckets where id = 'avatars'), 2097152::bigint,
  'avatar uploads are limited to 2 MiB');
select is((select file_size_limit from storage.buckets where id = 'listing-images'), 8388608::bigint,
  'listing image uploads are limited to 8 MiB');
select is((select file_size_limit from storage.buckets where id = 'identity-documents'), 4194304::bigint,
  'identity document uploads are limited to 4 MiB');
select is((select allowed_mime_types from storage.buckets where id = 'avatars'),
  array['image/jpeg', 'image/png', 'image/webp']::text[],
  'avatars accept only supported image MIME types');
select ok(exists (
  select 1 from pg_catalog.pg_policies
  where schemaname = 'storage' and tablename = 'objects'
    and policyname = 'Users manage own avatars' and cmd = 'ALL'
), 'avatar operations are scoped by owner policy');
select ok(exists (
  select 1 from pg_catalog.pg_policies
  where schemaname = 'storage' and tablename = 'objects'
    and policyname = 'Users manage own listing image staging files' and cmd = 'ALL'
), 'listing image staging operations are scoped by owner policy');
select ok(not exists (
  select 1 from pg_catalog.pg_policies
  where schemaname = 'storage' and tablename = 'objects'
    and policyname = 'Users read own identity documents' and cmd = 'SELECT'
), 'identity document reads are handled by the audited server proxy');
select ok(not exists (
  select 1 from pg_catalog.pg_policies
  where schemaname = 'storage' and tablename = 'objects'
    and policyname = 'Users upload own identity documents' and cmd = 'INSERT'
), 'identity document uploads use the validated server handler');
select ok(not exists (
  select 1 from pg_catalog.pg_policies
  where schemaname = 'storage' and tablename = 'objects'
    and policyname in ('Users read own identity documents', 'Users upload own identity documents')
    and cmd in ('UPDATE', 'DELETE', 'ALL')
), 'identity documents have no direct update or delete policy');

set local role authenticated;
set local request.jwt.claim.sub = '20000000-0000-4000-8000-000000000001';

select is((select pg_catalog.count(*) from storage.objects where bucket_id = 'avatars'), 1::bigint,
  'a user can list only their own avatar metadata');
select is((select pg_catalog.count(*) from storage.objects where bucket_id = 'listing-images'), 1::bigint,
  'a user can read only their own listing image metadata');
select is((select pg_catalog.count(*) from storage.objects where bucket_id = 'identity-documents'), 0::bigint,
  'a user cannot read identity document metadata through Storage');
select lives_ok(
  $$insert into storage.objects (bucket_id, name, owner_id, metadata) values ('avatars', '20000000-0000-4000-8000-000000000001/new.webp', '20000000-0000-4000-8000-000000000001', '{"mimetype":"image/webp","size":10}')$$,
  'a user can add avatar metadata in their own folder'
);
select throws_ok(
  $$insert into storage.objects (bucket_id, name, owner_id, metadata) values ('avatars', '20000000-0000-4000-8000-000000000002/forbidden.webp', '20000000-0000-4000-8000-000000000001', '{"mimetype":"image/webp","size":10}')$$,
  '42501', null,
  'a user cannot add avatar metadata in another folder'
);
select lives_ok(
  $$insert into storage.objects (bucket_id, name, owner_id, metadata) values ('listing-images', '20000000-0000-4000-8000-000000000001/new.webp', '20000000-0000-4000-8000-000000000001', '{"mimetype":"image/webp","size":10}')$$,
  'a user can add listing image metadata in their own folder'
);
select throws_ok(
  $$insert into storage.objects (bucket_id, name, owner_id, metadata) values ('listing-images', '20000000-0000-4000-8000-000000000002/forbidden.webp', '20000000-0000-4000-8000-000000000001', '{"mimetype":"image/webp","size":10}')$$,
  '42501', null,
  'a user cannot add listing image metadata in another folder'
);
select throws_ok(
  $$insert into storage.objects (bucket_id, name, owner_id, metadata) values ('identity-documents', '20000000-0000-4000-8000-000000000001/new.png', '20000000-0000-4000-8000-000000000001', '{"mimetype":"image/png","size":10}')$$,
  '42501', null,
  'a user cannot upload identity document metadata directly'
);
select throws_ok(
  $$insert into storage.objects (bucket_id, name, owner_id, metadata) values ('identity-documents', '20000000-0000-4000-8000-000000000002/forbidden.png', '20000000-0000-4000-8000-000000000001', '{"mimetype":"image/png","size":10}')$$,
  '42501', null,
  'a user cannot add identity document metadata in another folder'
);

select * from finish();
rollback;
