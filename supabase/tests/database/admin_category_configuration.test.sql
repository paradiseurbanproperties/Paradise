begin;

create extension if not exists pgtap with schema extensions;
select no_plan();

select ok((select relrowsecurity from pg_catalog.pg_class where oid = 'private.admin_category_change_requests'::regclass), 'category request records have RLS');
select ok((select relrowsecurity from pg_catalog.pg_class where oid = 'private.admin_category_audit_events'::regclass), 'category history has RLS');
select ok(not has_table_privilege('authenticated', 'private.admin_category_change_requests', 'SELECT,INSERT,UPDATE,DELETE'), 'authenticated users cannot read or mutate category requests directly');
select ok(not has_table_privilege('service_role', 'private.admin_category_audit_events', 'SELECT,INSERT,UPDATE,DELETE'), 'service role cannot bypass category audit');
select ok(not has_table_privilege('authenticated', 'public.categories', 'INSERT,UPDATE,DELETE'), 'clients cannot directly mutate the public category table');
select ok(has_function_privilege('authenticated', 'public.admin_list_category_configuration()', 'EXECUTE'), 'authenticated calls a guarded category read RPC');
select ok(not has_function_privilege('anon', 'public.admin_list_category_configuration()', 'EXECUTE'), 'anonymous users cannot call the category read RPC');
select ok(not has_function_privilege('service_role', 'public.admin_list_category_configuration()', 'EXECUTE'), 'service role cannot bypass category read authorization');
select ok(has_function_privilege('authenticated', 'public.admin_create_category(text,text,text,integer,boolean,uuid)', 'EXECUTE'), 'authenticated sessions can invoke a guarded category-create RPC');
select ok(has_function_privilege('authenticated', 'public.admin_update_category(uuid,text,text,text,integer,boolean,uuid)', 'EXECUTE'), 'authenticated sessions can invoke a guarded category-update RPC');
select ok(not has_function_privilege('anon', 'public.admin_create_category(text,text,text,integer,boolean,uuid)', 'EXECUTE'), 'anonymous users cannot create categories');
select ok(not has_function_privilege('service_role', 'public.admin_update_category(uuid,text,text,text,integer,boolean,uuid)', 'EXECUTE'), 'service role cannot bypass category update authorization');
select ok(not has_function_privilege('authenticated', 'private.admin_save_category(uuid,text,text,text,integer,boolean,uuid)', 'EXECUTE'), 'authenticated cannot execute the internal nullable-id helper');
select is((select proconfig from pg_catalog.pg_proc where oid = 'public.admin_update_category(uuid,text,text,text,integer,boolean,uuid)'::regprocedure), array['search_path=""'], 'category mutation pins an empty search path');

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
  ('96000000-0000-4000-8000-000000000001', 'category-admin@example.test', pg_catalog.now(), '{"username":"category_admin","display_name":"Admin Categorías","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('96000000-0000-4000-8000-000000000002', 'category-moderator@example.test', pg_catalog.now(), '{"username":"category_moderator","display_name":"Moderación","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('96000000-0000-4000-8000-000000000003', 'category-seller@example.test', pg_catalog.now(), '{"username":"category_seller","display_name":"Vendedor Categoría","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}');

insert into public.user_roles (user_id, role)
values ('96000000-0000-4000-8000-000000000001', 'admin');
insert into private.admin_permission_grants (user_id, permission_code, granted_by)
values ('96000000-0000-4000-8000-000000000002', 'moderation', '96000000-0000-4000-8000-000000000001');
insert into public.verification_requests (user_id, status, reviewed_at, closed_at)
values ('96000000-0000-4000-8000-000000000003', 'approved', pg_catalog.now(), pg_catalog.now());

create temporary table category_configuration_test_state (
  config jsonb,
  create_result jsonb,
  replay_result jsonb,
  noop_result jsonb,
  update_result jsonb,
  active_create_result jsonb,
  active_category_id uuid,
  category_updated_before timestamptz,
  category_updated_after timestamptz
);
insert into category_configuration_test_state default values;
grant all on category_configuration_test_state to authenticated;

set local role authenticated;
set local request.jwt.claim.sub = '96000000-0000-4000-8000-000000000001';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"96000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
select throws_ok($$select public.admin_list_category_configuration()$$, '42501', null, 'global admin at AAL1 cannot read category configuration');
select throws_ok($$select public.admin_create_category('AAL1', 'aal1', '', 1, true, '96100000-0000-4000-8000-000000000001')$$, '42501', null, 'global admin at AAL1 cannot mutate categories');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '96000000-0000-4000-8000-000000000002';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"96000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal2"}';
select throws_ok($$select public.admin_list_category_configuration()$$, '42501', null, 'delegated moderation staff cannot manage platform categories');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '96000000-0000-4000-8000-000000000001';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"96000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}';
update category_configuration_test_state
set config = public.admin_list_category_configuration();
update category_configuration_test_state
set create_result = public.admin_create_category(
  'Categoría Ficticia', 'categoria-ficticia', 'Categoría sintética para pgTAP.',
  100, true, '96100000-0000-4000-8000-000000000002'
);
update category_configuration_test_state
set replay_result = public.admin_create_category(
  'Categoría Ficticia', 'categoria-ficticia', 'Categoría sintética para pgTAP.',
  100, true, '96100000-0000-4000-8000-000000000002'
);
select throws_ok(
  $$select public.admin_create_category('Cambió el payload', 'categoria-ficticia', 'Categoría sintética para pgTAP.', 100, true, '96100000-0000-4000-8000-000000000002')$$,
  '22023', null, 'idempotency request UUID cannot be reused with a different payload'
);
select throws_ok(
  $$select public.admin_create_category('Slug inválido', 'Slug con espacios', '', 1, true, '96100000-0000-4000-8000-000000000003')$$,
  '22023', null, 'database validates category slugs independently of the form'
);
update category_configuration_test_state
set active_create_result = public.admin_create_category(
  'Categoría En Uso', 'categoria-en-uso', 'Fixture para bloquear una desactivación.',
  101, true, '96100000-0000-4000-8000-000000000004'
);
update category_configuration_test_state
set active_category_id = (active_create_result->>'categoryId')::uuid;
reset role;

insert into public.listings (
  id, seller_id, category_id, title, description, physical_condition,
  circularity_type, price_mxn_minor, status
) values (
  '96200000-0000-4000-8000-000000000001',
  '96000000-0000-4000-8000-000000000003',
  (select active_category_id from category_configuration_test_state),
  'Artículo sintético de categoría',
  'Fixture local para bloquear la desactivación de una categoría en uso.',
  'good', 'reused', 1200, 'active'
);

set local role authenticated;
set local request.jwt.claim.sub = '96000000-0000-4000-8000-000000000001';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"96000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}';
select throws_ok(
  $$select public.admin_update_category((select active_category_id from category_configuration_test_state), 'Categoría En Uso', 'categoria-en-uso', 'Fixture para bloquear una desactivación.', 101, false, '96100000-0000-4000-8000-000000000005')$$,
  '55000', null, 'active listing prevents category deactivation'
);
update category_configuration_test_state
set update_result = public.admin_update_category(
  (create_result->>'categoryId')::uuid,
  'Libros Recuperados', 'libros-recuperados', 'Libros reutilizables y restaurados.',
  100, true, '96100000-0000-4000-8000-000000000006'
);
reset role;
update public.categories
set updated_at = '2000-01-01 00:00:00+00'
where id = (select (create_result->>'categoryId')::uuid from category_configuration_test_state);
update category_configuration_test_state
set category_updated_before = (
  select categories.updated_at from public.categories as categories
  where categories.id = (select (create_result->>'categoryId')::uuid from category_configuration_test_state)
);
set local role authenticated;
set local request.jwt.claim.sub = '96000000-0000-4000-8000-000000000001';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"96000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}';
update category_configuration_test_state
set noop_result = public.admin_update_category(
  (create_result->>'categoryId')::uuid,
  'Libros Recuperados', 'libros-recuperados', 'Libros reutilizables y restaurados.',
  100, true, '96100000-0000-4000-8000-000000000007'
);
update category_configuration_test_state
set category_updated_after = (
  select categories.updated_at from public.categories as categories
  where categories.id = (select (create_result->>'categoryId')::uuid from category_configuration_test_state)
);
reset role;

select is((select create_result->>'changed' from category_configuration_test_state), 'true', 'creating category records a changed result');
select is((select replay_result->>'categoryId' from category_configuration_test_state), (select create_result->>'categoryId' from category_configuration_test_state), 'idempotent create returns the same category id');
select is((select update_result->>'changed' from category_configuration_test_state), 'true', 'editing category changes its public catalog fields');
select is((select noop_result->>'changed' from category_configuration_test_state), 'false', 'no-op category update does not create a change');
select is((select category_updated_after from category_configuration_test_state), (select category_updated_before from category_configuration_test_state), 'no-op leaves categories.updated_at untouched');
select is((select count(*)::integer from private.admin_category_audit_events), 3, 'two creates and one edit create audit entries, replay and no-op do not');
select is((select count(*)::integer from private.admin_category_change_requests), 4, 'idempotency store records both creates, one edit and one no-op');
select is((select count(*)::integer from private.admin_category_change_requests where request_id = '96100000-0000-4000-8000-000000000005'), 0, 'failed deactivation leaves no request or partial mutation');
select is((select new_values->>'slug' from private.admin_category_audit_events where category_id = (select (create_result->>'categoryId')::uuid from category_configuration_test_state) order by id desc limit 1), 'libros-recuperados', 'audit records the new public slug');
select is((select config #>> '{categories,0,name}' from category_configuration_test_state), (select name from public.categories order by sort_order, name, id limit 1), 'admin listing returns sorted category configuration');
select ok((select config::text not like '%@example.test%' from category_configuration_test_state), 'category report does not expose email addresses');
select ok((select config::text like '%inUseListingCount%' from category_configuration_test_state), 'category report includes a bounded-use indicator');
select throws_ok($$update private.admin_category_audit_events set action_code = action_code where id = (select min(id) from private.admin_category_audit_events)$$, '55000', null, 'category audit history is append-only');

select * from finish();
rollback;
