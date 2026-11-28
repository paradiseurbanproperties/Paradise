begin;

create extension if not exists pgtap with schema extensions;
select plan(28);

insert into auth.users (id, email) values
  ('10000000-0000-4000-8000-000000000001', 'phase04-user-1@example.test'),
  ('10000000-0000-4000-8000-000000000002', 'phase04-user-2@example.test'),
  ('10000000-0000-4000-8000-000000000003', 'phase04-user-3@example.test'),
  ('10000000-0000-4000-8000-000000000004', 'phase04-user-4@example.test');

insert into public.profiles (id, username, display_name, created_at, updated_at) values
  ('10000000-0000-4000-8000-000000000001', 'test_user_1', 'Usuario Uno', pg_catalog.now() - interval '2 days', pg_catalog.now() - interval '1 day'),
  ('10000000-0000-4000-8000-000000000002', 'test_user_2', 'Usuario Dos', pg_catalog.now() - interval '2 days', pg_catalog.now() - interval '1 day');

insert into public.user_roles (user_id, role) values
  ('10000000-0000-4000-8000-000000000001', 'user'),
  ('10000000-0000-4000-8000-000000000002', 'user');

insert into public.user_preferences (user_id, created_at, updated_at) values
  ('10000000-0000-4000-8000-000000000001', pg_catalog.now() - interval '2 days', pg_catalog.now() - interval '1 day'),
  ('10000000-0000-4000-8000-000000000002', pg_catalog.now() - interval '2 days', pg_catalog.now() - interval '1 day');

select is(
  (select pg_catalog.count(*) from pg_catalog.pg_class c
   join pg_catalog.pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public'
     and c.relname = any (array['profiles', 'user_roles', 'user_preferences', 'user_consents', 'categories'])
     and c.relrowsecurity),
  5::bigint,
  'RLS is enabled on every foundational public table'
);

select is(
  (select pg_catalog.count(*) from public.categories where is_active),
  13::bigint,
  'the initial circular category catalog contains thirteen active entries'
);

set local role authenticated;
set local request.jwt.claim.sub = '10000000-0000-4000-8000-000000000001';

select is((select pg_catalog.count(*) from public.profiles), 2::bigint,
  'authenticated users can read public profiles');
select is((select pg_catalog.count(*) from public.user_roles), 1::bigint,
  'a user can read only their own role assignment');
select lives_ok(
  $$update public.profiles set display_name = 'Nombre actualizado' where id = '10000000-0000-4000-8000-000000000001'$$,
  'a user can update their own profile'
);
select ok(
  (select updated_at > created_at from public.profiles where id = '10000000-0000-4000-8000-000000000001'),
  'the profile update trigger advances updated_at'
);
update public.profiles set display_name = 'Cambio ajeno'
where id = '10000000-0000-4000-8000-000000000002';
select is(
  (select display_name from public.profiles where id = '10000000-0000-4000-8000-000000000002'),
  'Usuario Dos',
  'a user cannot update another profile'
);
select throws_ok(
  $$insert into public.profiles (id, username, display_name) values ('10000000-0000-4000-8000-000000000004', 'attacker', 'No autorizado')$$,
  '42501',
  null,
  'a user cannot insert a profile for another account'
);

set local request.jwt.claim.sub = '10000000-0000-4000-8000-000000000003';
select lives_ok(
  $$insert into public.profiles (id, username, display_name) values ('10000000-0000-4000-8000-000000000003', 'test_user_3', 'Usuario Tres')$$,
  'a user can create their own profile'
);

set local request.jwt.claim.sub = '10000000-0000-4000-8000-000000000001';
select is((select pg_catalog.count(*) from public.user_preferences), 1::bigint,
  'a user can read only their own preferences');
select lives_ok(
  $$update public.user_preferences set theme = 'dark' where user_id = '10000000-0000-4000-8000-000000000001'$$,
  'a user can update their own preferences'
);
select ok(
  (select updated_at > created_at from public.user_preferences where user_id = '10000000-0000-4000-8000-000000000001'),
  'the preference update trigger advances updated_at'
);
update public.user_preferences set theme = 'dark'
where user_id = '10000000-0000-4000-8000-000000000002';
set local role service_role;
select is(
  (select theme from public.user_preferences where user_id = '10000000-0000-4000-8000-000000000002'),
  'system',
  'a user cannot update another account preferences'
);
set local role authenticated;
select throws_ok(
  $$insert into public.user_preferences (user_id) values ('10000000-0000-4000-8000-000000000004')$$,
  '42501',
  null,
  'a user cannot create preferences for another account'
);
select ok(
  not pg_catalog.has_table_privilege(current_user, 'public.user_roles', 'INSERT'),
  'authenticated users have no table privilege to write roles'
);
select ok(
  not pg_catalog.has_table_privilege(current_user, 'public.user_consents', 'INSERT'),
  'authenticated users have no table privilege to write consents'
);

set local role service_role;
select lives_ok(
  $$insert into public.user_consents (user_id, document_type, document_version) values ('10000000-0000-4000-8000-000000000001', 'terms', 'test-1')$$,
  'the trusted server can append a consent record'
);
select is(
  (select pg_catalog.count(*) from public.user_consents
   where user_id = '10000000-0000-4000-8000-000000000001' and accepted_at is not null),
  1::bigint,
  'the database assigns the consent timestamp'
);
select throws_ok(
  $$insert into public.user_consents (user_id, document_type, document_version, accepted_at) values ('10000000-0000-4000-8000-000000000001', 'privacy', 'test-1', pg_catalog.now() - interval '1 year')$$,
  '42501',
  null,
  'the trusted server cannot override the consent timestamp'
);
select ok(
  not pg_catalog.has_table_privilege(current_user, 'public.user_consents', 'UPDATE')
  and not pg_catalog.has_table_privilege(current_user, 'public.user_consents', 'DELETE'),
  'the trusted server has append-only consent privileges'
);

set local role authenticated;
set local request.jwt.claim.sub = '10000000-0000-4000-8000-000000000001';
select is((select pg_catalog.count(*) from public.user_consents), 1::bigint,
  'a user can read their own consent history');
set local request.jwt.claim.sub = '10000000-0000-4000-8000-000000000002';
select is((select pg_catalog.count(*) from public.user_consents), 0::bigint,
  'a user cannot read another account consent history');

set local role service_role;
update public.categories set is_active = false where slug = 'electronica';
set local role anon;
select is((select pg_catalog.count(*) from public.categories where slug = 'tecnologia'), 1::bigint,
  'anonymous visitors can read active categories');
select is((select pg_catalog.count(*) from public.categories where slug = 'electronica'), 0::bigint,
  'anonymous visitors cannot read inactive categories');

reset role;
select ok(
  not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles'
      and column_name in ('email', 'phone', 'address', 'curp', 'ine_number', 'identity_document')
  ),
  'public profiles contain no private contact or identity document fields'
);
select ok(pg_catalog.to_regclass('public.profiles_username_unique') is not null,
  'profiles have a unique username index');
select ok(pg_catalog.to_regclass('public.categories_parent_id_idx') is not null,
  'categories have an index for the parent foreign key');
select throws_ok(
  $$insert into public.profiles (id, username, display_name) values ('10000000-0000-4000-8000-000000000004', 'Invalid Name', 'Usuario Cuatro')$$,
  '23514',
  null,
  'the username constraint rejects non-normalized values'
);

select * from finish();
rollback;
