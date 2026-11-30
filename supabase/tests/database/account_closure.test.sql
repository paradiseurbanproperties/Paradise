begin;

create extension if not exists pgtap with schema extensions;
select no_plan();

select ok(not has_function_privilege('anon', 'public.begin_my_account_closure(text)', 'EXECUTE'), 'visitors cannot begin account closure');
select ok(not has_function_privilege('authenticated', 'public.service_complete_account_closure(uuid,uuid,uuid)', 'EXECUTE'), 'clients cannot finalize account closure');
select ok(has_function_privilege('service_role', 'public.service_complete_account_closure(uuid,uuid,uuid)', 'EXECUTE'), 'server service can finalize account closure');
select ok((select relrowsecurity from pg_catalog.pg_class where oid = 'private.account_closure_assets'::regclass), 'closure asset paths are protected by RLS');
select ok(not has_table_privilege('authenticated', 'private.account_closure_assets', 'SELECT,INSERT,UPDATE,DELETE'), 'clients cannot access closure asset paths');

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
  ('a2000000-0000-4000-8000-000000000001', 'closure-first@example.test', pg_catalog.now(), '{"username":"closure_first","display_name":"Persona Cierre","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}');

set local role authenticated;
set local request.jwt.claim.sub = 'a2000000-0000-4000-8000-000000000001';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"a2000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
select throws_ok($$select public.begin_my_account_closure('no')$$, '22023', null, 'closure requires the exact explicit confirmation');
select is(public.request_account_deletion()->>'status', 'pending', 'user submits a closure request first');
select is(public.begin_my_account_closure('CERRAR')->>'status', 'processing', 'user can start their requested closure');
select is(public.begin_my_account_closure('CERRAR')->>'status', 'processing', 'retrying the start is idempotent');
select is(public.get_my_account_deletion_request()->>'status', 'processing', 'the owner can see processing state');
reset role;

select is((select account_status from private.account_controls where user_id = 'a2000000-0000-4000-8000-000000000001'), 'closed', 'commercial access is closed before external cleanup');
select is((select username from public.profiles where id = 'a2000000-0000-4000-8000-000000000001'), 'cerrada_a2000000000040008000', 'public username is pseudonymized');
select is((select display_name from public.profiles where id = 'a2000000-0000-4000-8000-000000000001'), 'Cuenta cerrada', 'public display name is anonymized');
select is((select count(*) from private.account_deletion_events where actor_id = 'a2000000-0000-4000-8000-000000000001' and action_code = 'processing_started'), 1::bigint, 'processing start is audited once');
select pg_catalog.set_config('test.account_closure_request_id', (
  select id::text from private.account_deletion_requests
  where user_id = 'a2000000-0000-4000-8000-000000000001' and status = 'processing'
), true);

set local role service_role;
select is(public.service_mark_account_closure_assets_deleted(pg_catalog.current_setting('test.account_closure_request_id')::uuid), 0, 'empty asset set is safe to complete');
select is(public.service_complete_account_closure(
  pg_catalog.current_setting('test.account_closure_request_id')::uuid,
  'a2000000-0000-4000-8000-000000000001',
  'a2000000-0000-4000-8000-000000000001'
)->>'status', 'completed', 'server completes the closure after cleanup');
select is(public.service_complete_account_closure(
  pg_catalog.current_setting('test.account_closure_request_id')::uuid,
  'a2000000-0000-4000-8000-000000000001',
  'a2000000-0000-4000-8000-000000000001'
)->>'idempotent', 'true', 'repeated server completion is idempotent');
reset role;

select is((select status from private.account_deletion_requests where user_id = 'a2000000-0000-4000-8000-000000000001'), 'completed', 'request history reaches a terminal state');
select is((select count(*) from private.account_deletion_events where actor_id = 'a2000000-0000-4000-8000-000000000001' and action_code = 'completed'), 1::bigint, 'completion is audited once');
set local role authenticated;
set local request.jwt.claim.sub = 'a2000000-0000-4000-8000-000000000001';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"a2000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
select throws_ok($$select public.request_account_deletion()$$, '55000', null, 'closed accounts cannot create new deletion requests');
reset role;

select * from finish();
rollback;
