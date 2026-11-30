begin;

create extension if not exists pgtap with schema extensions;
select no_plan();

select ok((select relrowsecurity from pg_catalog.pg_class where oid = 'private.environmental_factor_versions'::regclass), 'factor versions use RLS');
select ok((select relrowsecurity from pg_catalog.pg_class where oid = 'private.environmental_factor_states'::regclass), 'factor states use RLS');
select ok((select relrowsecurity from pg_catalog.pg_class where oid = 'private.environmental_factor_active'::regclass), 'active factor mapping uses RLS');
select ok((select relrowsecurity from pg_catalog.pg_class where oid = 'private.environmental_factor_change_requests'::regclass), 'factor requests use RLS');
select ok((select relrowsecurity from pg_catalog.pg_class where oid = 'private.environmental_factor_audit_events'::regclass), 'factor audit uses RLS');
select ok(not has_table_privilege('anon', 'private.environmental_factor_versions', 'SELECT,INSERT,UPDATE,DELETE'), 'anonymous users cannot read or write factor versions');
select ok(not has_table_privilege('authenticated', 'private.environmental_factor_states', 'SELECT,INSERT,UPDATE,DELETE'), 'authenticated users cannot read or write factor states');
select ok(not has_table_privilege('service_role', 'private.environmental_factor_audit_events', 'SELECT,INSERT,UPDATE,DELETE'), 'service role cannot directly bypass factor audit');
select ok(has_function_privilege('authenticated', 'public.admin_list_environmental_factor_catalog()', 'EXECUTE'), 'authenticated sessions reach a guarded factor catalog read');
select ok(not has_function_privilege('anon', 'public.admin_list_environmental_factor_catalog()', 'EXECUTE'), 'anonymous users cannot call the factor catalog read');
select ok(not has_function_privilege('service_role', 'public.admin_list_environmental_factor_catalog()', 'EXECUTE'), 'service role cannot bypass factor catalog authorization');
select ok(has_function_privilege('authenticated', 'public.admin_submit_environmental_factor(uuid,text,numeric,text,numeric,text,text,text,text,text,date,date,uuid)', 'EXECUTE'), 'authenticated sessions reach a guarded factor submission');
select ok(not has_function_privilege('anon', 'public.admin_submit_environmental_factor(uuid,text,numeric,text,numeric,text,text,text,text,text,date,date,uuid)', 'EXECUTE'), 'anonymous users cannot submit factors');
select ok(not has_function_privilege('service_role', 'public.admin_submit_environmental_factor(uuid,text,numeric,text,numeric,text,text,text,text,text,date,date,uuid)', 'EXECUTE'), 'service role cannot bypass factor submission authorization');
select ok(has_function_privilege('authenticated', 'public.admin_review_environmental_factor(uuid,text,text,uuid)', 'EXECUTE'), 'authenticated sessions reach a guarded independent review');
select ok(not has_function_privilege('anon', 'public.admin_review_environmental_factor(uuid,text,text,uuid)', 'EXECUTE'), 'anonymous users cannot review factors');
select ok(not has_function_privilege('service_role', 'public.admin_review_environmental_factor(uuid,text,text,uuid)', 'EXECUTE'), 'service role cannot bypass independent review authorization');
select is((select proconfig from pg_catalog.pg_proc where oid = 'public.admin_review_environmental_factor(uuid,text,text,uuid)'::regprocedure), array['search_path=""'], 'review RPC pins an empty search path');
select is((select count(*)::integer from private.environmental_factor_versions), 0, 'migration starts with no unverified or demonstration factors');
select is((select count(*)::integer from private.environmental_factor_active), 0, 'no environmental factor is active by default');

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
  ('99000000-0000-4000-8000-000000000001', 'factor-admin-one@example.test', pg_catalog.now(), '{"username":"factor_admin_one","display_name":"Admin de factores uno","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('99000000-0000-4000-8000-000000000002', 'factor-admin-two@example.test', pg_catalog.now(), '{"username":"factor_admin_two","display_name":"Admin de factores dos","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('99000000-0000-4000-8000-000000000003', 'factor-moderator@example.test', pg_catalog.now(), '{"username":"factor_moderator","display_name":"Moderación de prueba","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}');

insert into public.user_roles (user_id, role) values
  ('99000000-0000-4000-8000-000000000001', 'admin'),
  ('99000000-0000-4000-8000-000000000002', 'admin');
insert into private.admin_permission_grants (user_id, permission_code, granted_by)
values ('99000000-0000-4000-8000-000000000003', 'moderation', '99000000-0000-4000-8000-000000000001');

create temporary table environmental_factor_test_state (
  initial_catalog jsonb,
  first_submit jsonb,
  first_replay jsonb,
  first_review jsonb,
  second_submit jsonb,
  second_review jsonb,
  rejected_submit jsonb,
  rejected_review jsonb,
  retired_result jsonb,
  final_catalog jsonb
);
insert into environmental_factor_test_state default values;
grant all on environmental_factor_test_state to authenticated;

set local role anon;
set local request.jwt.claim.role = 'anon';
set local request.jwt.claims = '{"role":"anon","aal":"aal2"}';
select throws_ok($$select public.admin_list_environmental_factor_catalog()$$, '42501', null, 'anonymous users cannot read the catalog');
select throws_ok($$select public.admin_submit_environmental_factor(null,'avoided_co2e_kg',1,'kgCO2e/item',0,'sufficient basis','Test source','https://example.test/source','Methodology text long enough for validation.','Scope description long enough.',current_date,null,'99100000-0000-4000-8000-000000000001')$$, '42501', null, 'anonymous users cannot submit a factor');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '99000000-0000-4000-8000-000000000001';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"99000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
select throws_ok($$select public.admin_list_environmental_factor_catalog()$$, '42501', null, 'global admin at AAL1 cannot read environmental factors');
select throws_ok($$select public.admin_submit_environmental_factor(null,'avoided_co2e_kg',1,'kgCO2e/item',0,'sufficient basis','Test source','https://example.test/source','Methodology text long enough for validation.','Scope description long enough.',current_date,null,'99100000-0000-4000-8000-000000000002')$$, '42501', null, 'global admin at AAL1 cannot submit a factor');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '99000000-0000-4000-8000-000000000003';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"99000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal2"}';
select throws_ok($$select public.admin_list_environmental_factor_catalog()$$, '42501', null, 'delegated moderation staff cannot see global sustainability configuration');
select throws_ok($$select public.admin_submit_environmental_factor(null,'avoided_co2e_kg',1,'kgCO2e/item',0,'sufficient basis','Test source','https://example.test/source','Methodology text long enough for validation.','Scope description long enough.',current_date,null,'99100000-0000-4000-8000-000000000003')$$, '42501', null, 'delegated moderation staff cannot submit a factor');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '99000000-0000-4000-8000-000000000001';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"99000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}';
update environmental_factor_test_state set initial_catalog = public.admin_list_environmental_factor_catalog();
select is((select pg_catalog.jsonb_array_length(initial_catalog->'factors') from environmental_factor_test_state), 0, 'initial admin catalog has no factors');
update environmental_factor_test_state set first_submit = public.admin_submit_environmental_factor(
  (select id from public.categories where slug = 'tecnologia'),
  'avoided_co2e_kg', 0.12345678, 'kgCO2e/item', 12.5000,
  'Intervalo ficticio reportado solo para pgTAP.', 'Prueba sintética de pgTAP', 'https://example.test/factor',
  'Metodología ficticia suficiente para comprobar validaciones y auditoría.',
  'Fixture de prueba sin validez científica ni uso fuera de esta transacción.',
  '2026-01-01', null, '99100000-0000-4000-8000-000000000010'
);
update environmental_factor_test_state set first_replay = public.admin_submit_environmental_factor(
  (select id from public.categories where slug = 'tecnologia'),
  'avoided_co2e_kg', 0.12345678, 'kgCO2e/item', 12.5000,
  'Intervalo ficticio reportado solo para pgTAP.', 'Prueba sintética de pgTAP', 'https://example.test/factor',
  'Metodología ficticia suficiente para comprobar validaciones y auditoría.',
  'Fixture de prueba sin validez científica ni uso fuera de esta transacción.',
  '2026-01-01', null, '99100000-0000-4000-8000-000000000010'
);
select is((select first_submit->>'factorId' from environmental_factor_test_state), (select first_replay->>'factorId' from environmental_factor_test_state), 'same submit request replays its first factor id');
select is((select first_submit->>'version' from environmental_factor_test_state), '1', 'first factor starts at version one');
select throws_ok(
  $$select public.admin_submit_environmental_factor((select id from public.categories where slug = 'tecnologia'),'avoided_co2e_kg',0.22345678,'kgCO2e/item',12.5,'Intervalo ficticio reportado solo para pgTAP.','Prueba sintética de pgTAP','https://example.test/factor','Metodología ficticia suficiente para comprobar validaciones y auditoría.','Fixture de prueba sin validez científica ni uso fuera de esta transacción.','2026-01-01',null,'99100000-0000-4000-8000-000000000010')$$,
  '22023', null, 'an idempotency key cannot be reused with a different factor payload'
);
select throws_ok(
  $$select public.admin_submit_environmental_factor((select id from public.categories where slug = 'tecnologia'),'avoided_co2e_kg',0.1,'L/item',5,'Intervalo ficticio reportado solo para pgTAP.','Prueba sintética de pgTAP','https://example.test/factor','Metodología ficticia suficiente para comprobar validaciones y auditoría.','Fixture de prueba sin validez científica ni uso fuera de esta transacción.','2026-01-01',null,'99100000-0000-4000-8000-000000000011')$$,
  '22023', null, 'database rejects a unit that does not match the selected indicator'
);
select throws_ok(
  $$select public.admin_submit_environmental_factor((select id from public.categories where slug = 'tecnologia'),'avoided_co2e_kg',0.1,'kgCO2e/item',5,'Intervalo ficticio reportado solo para pgTAP.','Prueba sintética de pgTAP','http://example.test/factor','Metodología ficticia suficiente para comprobar validaciones y auditoría.','Fixture de prueba sin validez científica ni uso fuera de esta transacción.','2026-01-01',null,'99100000-0000-4000-8000-000000000012')$$,
  '22023', null, 'database rejects a non-HTTPS source url'
);
select throws_ok(
  $$select public.admin_submit_environmental_factor((select id from public.categories where slug = 'tecnologia'),'avoided_co2e_kg',0.1,'kgCO2e/item',5,'Intervalo ficticio reportado solo para pgTAP.','Prueba sintética de pgTAP','https://example.test/factor','Metodología ficticia suficiente para comprobar validaciones y auditoría.','Fixture de prueba sin validez científica ni uso fuera de esta transacción.','2026-02-01','2026-01-01','99100000-0000-4000-8000-000000000013')$$,
  '22023', null, 'database rejects an inverted validity range'
);
select throws_ok($$select public.admin_review_environmental_factor((select (first_submit->>'factorId')::uuid from environmental_factor_test_state),'approve','methodology_reviewed','99100000-0000-4000-8000-000000000020')$$, '42501', null, 'a submitter cannot approve their own factor');
select throws_ok($$select public.admin_review_environmental_factor((select (first_submit->>'factorId')::uuid from environmental_factor_test_state),'reject','source_unverified','99100000-0000-4000-8000-000000000021')$$, '42501', null, 'a submitter cannot reject their own factor');
select throws_ok($$select public.admin_review_environmental_factor((select (first_submit->>'factorId')::uuid from environmental_factor_test_state),'approve','source_unverified','99100000-0000-4000-8000-000000000022')$$, '22023', null, 'approval requires its specific review reason code');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '99000000-0000-4000-8000-000000000002';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"99000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal2"}';
update environmental_factor_test_state set first_review = public.admin_review_environmental_factor(
  (first_submit->>'factorId')::uuid, 'approve', 'methodology_reviewed', '99100000-0000-4000-8000-000000000023'
);
select is((select first_review->>'status' from environmental_factor_test_state), 'active', 'different global admin approves the pending factor');
reset role;
select is((select count(*)::integer from private.environmental_factor_active), 1, 'approved factor occupies one active category and indicator slot');
set local role authenticated;
update environmental_factor_test_state set second_submit = public.admin_submit_environmental_factor(
  (select id from public.categories where slug = 'tecnologia'),
  'avoided_co2e_kg', 0.2, 'kgCO2e/item', 15,
  'Segunda banda ficticia solo para pgTAP.', 'Segunda prueba sintética', 'https://example.test/factor-v2',
  'Segunda metodología ficticia para comprobar reemplazo versionado.',
  'Segundo fixture de prueba sin validez científica.',
  '2026-02-01', null, '99100000-0000-4000-8000-000000000030'
);
select is((select second_submit->>'version' from environmental_factor_test_state), '2', 'new proposal increments the category-indicator version');
select throws_ok($$select public.admin_review_environmental_factor((select (second_submit->>'factorId')::uuid from environmental_factor_test_state),'approve','methodology_reviewed','99100000-0000-4000-8000-000000000031')$$, '42501', null, 'second submitter cannot approve their own new version');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '99000000-0000-4000-8000-000000000001';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"99000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}';
update environmental_factor_test_state set second_review = public.admin_review_environmental_factor(
  (second_submit->>'factorId')::uuid, 'approve', 'methodology_reviewed', '99100000-0000-4000-8000-000000000032'
);
update environmental_factor_test_state set rejected_submit = public.admin_submit_environmental_factor(
  (select id from public.categories where slug = 'tecnologia'),
  'avoided_co2e_kg', 0.3, 'kgCO2e/item', 25,
  'Banda ficticia solo para comprobar rechazo.', 'Tercera prueba sintética', 'https://example.test/factor-v3',
  'Tercera metodología ficticia para probar la decisión de rechazo.',
  'Tercer fixture de prueba sin validez científica.',
  '2026-03-01', null, '99100000-0000-4000-8000-000000000040'
);
select is((select second_review->>'status' from environmental_factor_test_state), 'active', 'new version becomes the active candidate only after independent approval');
reset role;
select is((select status from private.environmental_factor_states where factor_id = (select (first_submit->>'factorId')::uuid from environmental_factor_test_state)), 'superseded', 'previous active factor remains in history as superseded');
set local role authenticated;
select throws_ok($$select public.admin_review_environmental_factor((select (rejected_submit->>'factorId')::uuid from environmental_factor_test_state),'retire','source_superseded','99100000-0000-4000-8000-000000000041')$$, '55000', null, 'pending factor cannot be retired as if it were active');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '99000000-0000-4000-8000-000000000002';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"99000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal2"}';
update environmental_factor_test_state set rejected_review = public.admin_review_environmental_factor(
  (rejected_submit->>'factorId')::uuid, 'reject', 'scope_not_applicable', '99100000-0000-4000-8000-000000000042'
);
select is((select rejected_review->>'status' from environmental_factor_test_state), 'rejected', 'reviewer can reject a pending factor with a catalogued reason');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '99000000-0000-4000-8000-000000000001';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"99000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}';
update environmental_factor_test_state set retired_result = public.admin_review_environmental_factor(
  (second_submit->>'factorId')::uuid, 'retire', 'methodology_outdated', '99100000-0000-4000-8000-000000000050'
);
update environmental_factor_test_state set final_catalog = public.admin_list_environmental_factor_catalog();
select is((select retired_result->>'status' from environmental_factor_test_state), 'retired', 'administrator can retire an active factor with a catalogued reason');
reset role;
select is((select count(*)::integer from private.environmental_factor_active), 0, 'retirement removes the current factor mapping');
select is((select status from private.environmental_factor_states where factor_id = (select (second_submit->>'factorId')::uuid from environmental_factor_test_state)), 'retired', 'retirement keeps the factor version and marks its state');
select is((select status from private.environmental_factor_states where factor_id = (select (rejected_submit->>'factorId')::uuid from environmental_factor_test_state)), 'rejected', 'rejected factor remains separately versioned');
select is((select pg_catalog.jsonb_array_length(final_catalog->'factors') from environmental_factor_test_state), 3, 'catalog retains all submitted versions');
select is((
  select items.factor->>'factorValue'
  from environmental_factor_test_state as state
  cross join lateral pg_catalog.jsonb_array_elements(state.final_catalog->'factors') as items(factor)
  where items.factor->>'id' = (state.rejected_submit->>'factorId')
), '0.30000000', 'admin DTO preserves numeric value as an exact decimal string');
select ok((select final_catalog::text not like '%@example.test%' from environmental_factor_test_state), 'factor catalog never exposes account email addresses');
select is((select pg_catalog.jsonb_array_length(final_catalog->'recentEvents') from environmental_factor_test_state), 8, 'catalog history includes submission, review, supersession and retirement events');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '99000000-0000-4000-8000-000000000001';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"99000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}';
select throws_ok($$select * from private.environmental_factor_versions$$, '42501', null, 'authenticated cannot read factor versions directly');
select throws_ok($$select * from private.environmental_factor_audit_events$$, '42501', null, 'authenticated cannot read factor history directly');
reset role;

select throws_ok($$update private.environmental_factor_versions set factor_value = 99 where version = 1$$, '55000', null, 'factor version values cannot be edited in place');
select throws_ok($$delete from private.environmental_factor_audit_events$$, '55000', null, 'factor audit events cannot be deleted');
select throws_ok($$delete from private.environmental_factor_change_requests$$, '55000', null, 'factor idempotency records cannot be deleted');
select is((select count(*)::integer from private.environmental_factor_change_requests), 7, 'request retries do not duplicate the seven accepted writes');

select * from finish();
rollback;
