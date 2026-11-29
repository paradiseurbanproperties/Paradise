begin;

create extension if not exists pgtap with schema extensions;
select plan(16);

select ok(
  exists (
    select 1 from pg_catalog.pg_trigger
    where tgrelid = 'auth.users'::regclass
      and tgname = 'on_auth_user_created'
      and not tgisinternal
  ),
  'Auth user creation is connected to the profile bootstrap trigger'
);
select ok(
  (select prosecdef from pg_catalog.pg_proc
   where oid = 'private.handle_auth_user_created()'::regprocedure),
  'the bootstrap trigger runs with its narrowly scoped owner privileges'
);
select ok(
  (select proconfig @> array['search_path=""'] from pg_catalog.pg_proc
   where oid = 'private.handle_auth_user_created()'::regprocedure),
  'the bootstrap function fixes an empty search_path'
);
select ok(
  not pg_catalog.has_function_privilege('anon', 'private.handle_auth_user_created()', 'EXECUTE')
  and not pg_catalog.has_function_privilege('authenticated', 'private.handle_auth_user_created()', 'EXECUTE')
  and not pg_catalog.has_function_privilege('service_role', 'private.handle_auth_user_created()', 'EXECUTE'),
  'API roles cannot call the trigger function directly'
);

insert into auth.users (id, email, raw_user_meta_data) values (
  '50000000-0000-4000-8000-000000000001',
  'auth-bootstrap@example.test',
  '{"username":"circular_user","display_name":"Cuenta Circular","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28","role":"admin"}'
);

select is(
  (select username from public.profiles where id = '50000000-0000-4000-8000-000000000001'),
  'circular_user',
  'a valid signup creates a normalized public profile'
);
select is(
  (select role from public.user_roles where user_id = '50000000-0000-4000-8000-000000000001'),
  'user',
  'the database assigns the base user role'
);
select is(
  (select pg_catalog.count(*) from public.user_roles
   where user_id = '50000000-0000-4000-8000-000000000001' and role = 'admin'),
  0::bigint,
  'a role claim in user metadata cannot grant administrator access'
);
select is(
  (select pg_catalog.count(*) from public.user_preferences
   where user_id = '50000000-0000-4000-8000-000000000001'),
  1::bigint,
  'signup initializes private user preferences'
);
select is(
  (select pg_catalog.count(*) from public.user_consents
   where user_id = '50000000-0000-4000-8000-000000000001'),
  2::bigint,
  'signup records separate terms and privacy consent snapshots'
);
select is(
  (select document_version from public.user_consents
   where user_id = '50000000-0000-4000-8000-000000000001' and document_type = 'terms'),
  'draft-2026-11-28',
  'terms consent records the server-approved document version'
);
select is(
  (select document_version from public.user_consents
   where user_id = '50000000-0000-4000-8000-000000000001' and document_type = 'privacy'),
  'draft-2026-11-28',
  'privacy consent records the server-approved document version'
);

select throws_ok(
  $$insert into auth.users (id, email, raw_user_meta_data) values ('50000000-0000-4000-8000-000000000002', 'missing-consent@example.test', '{"username":"no_consent","display_name":"Sin consentimiento"}')$$,
  '22023',
  'invalid signup metadata',
  'signup without both current consent versions is rejected atomically'
);
select throws_ok(
  $$insert into auth.users (id, email, raw_user_meta_data) values ('50000000-0000-4000-8000-000000000003', 'invalid-username@example.test', '{"username":"Invalid_Name","display_name":"Usuario inválido","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}')$$,
  '22023',
  'invalid signup metadata',
  'signup rejects a non-normalized username'
);
select throws_ok(
  $$insert into auth.users (id, email, raw_user_meta_data) values ('50000000-0000-4000-8000-000000000004', 'old-consent@example.test', '{"username":"old_consent","display_name":"Versión anterior","terms_version":"old","privacy_version":"draft-2026-11-28"}')$$,
  '22023',
  'invalid signup metadata',
  'signup rejects stale or unknown legal document versions'
);
select throws_ok(
  $$insert into auth.users (id, email, raw_user_meta_data) values ('50000000-0000-4000-8000-000000000005', 'duplicate-username@example.test', '{"username":"circular_user","display_name":"Nombre repetido","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}')$$,
  '23505',
  null,
  'a duplicate username rolls back auth user provisioning'
);
select is(
  (select pg_catalog.count(*) from auth.users where id = '50000000-0000-4000-8000-000000000005'),
  0::bigint,
  'a failed bootstrap leaves no partially provisioned auth user'
);

select * from finish();
rollback;
