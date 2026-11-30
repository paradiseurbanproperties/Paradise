begin;

create extension if not exists pgtap with schema extensions;
select no_plan();

select ok((select relrowsecurity from pg_catalog.pg_class where oid = 'private.account_deletion_requests'::regclass), 'deletion request table has RLS');
select ok((select relrowsecurity from pg_catalog.pg_class where oid = 'private.account_deletion_events'::regclass), 'deletion audit table has RLS');
select ok(not has_table_privilege('authenticated', 'private.account_deletion_requests', 'SELECT,INSERT,UPDATE,DELETE'), 'clients have no direct deletion request table access');
select ok(not has_function_privilege('anon', 'public.request_account_deletion()', 'EXECUTE'), 'visitors cannot request deletion');

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
  ('a1000000-0000-4000-8000-000000000001', 'deletion-first@example.test', pg_catalog.now(), '{"username":"deletion_first","display_name":"Cuenta Primera","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('a1000000-0000-4000-8000-000000000002', 'deletion-second@example.test', pg_catalog.now(), '{"username":"deletion_second","display_name":"Cuenta Segunda","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('a1000000-0000-4000-8000-000000000003', 'deletion-admin@example.test', pg_catalog.now(), '{"username":"deletion_admin","display_name":"Admin Solicitudes","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}');
insert into public.user_roles (user_id, role) values ('a1000000-0000-4000-8000-000000000003', 'admin');

set local role authenticated;
set local request.jwt.claim.sub = 'a1000000-0000-4000-8000-000000000001';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"a1000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
select is(public.request_account_deletion()->>'status', 'pending', 'account can request deletion');
select is(public.request_account_deletion()->>'requestId', public.get_my_account_deletion_request()->>'requestId', 'retry returns the same pending request');
select is(public.get_my_account_deletion_request()->>'status', 'pending', 'requester sees their pending request');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = 'a1000000-0000-4000-8000-000000000003';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"a1000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal1"}';
select throws_ok($$select public.admin_list_account_deletion_requests()$$, '42501', null, 'admin without MFA cannot read deletion queue');
set local request.jwt.claims = '{"sub":"a1000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal2"}';
select is(public.admin_list_account_deletion_requests()->>'total', '1', 'AAL2 accounts admin sees pending count');
select is(public.admin_list_account_deletion_requests() #>> '{items,0,username}', 'deletion_first', 'queue shows only the requester public username');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = 'a1000000-0000-4000-8000-000000000002';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"a1000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}';
select is(public.get_my_account_deletion_request(), null::jsonb, 'another account cannot see the request');
select is(public.cancel_account_deletion_request(), null::jsonb, 'another account cannot cancel it');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = 'a1000000-0000-4000-8000-000000000001';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"a1000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
select is(public.cancel_account_deletion_request()->>'status', 'cancelled', 'requester can cancel the pending request');
select is(public.get_my_account_deletion_request()->>'status', 'cancelled', 'requester sees cancellation');
select is(public.request_account_deletion()->>'status', 'pending', 'requester can submit a new request after cancellation');
reset role;

select is((select pg_catalog.count(*) from private.account_deletion_requests where user_id = 'a1000000-0000-4000-8000-000000000001'), 2::bigint, 'cancelled history remains alongside new pending request');
select is((select pg_catalog.count(*) from private.account_deletion_events where actor_id = 'a1000000-0000-4000-8000-000000000001'), 3::bigint, 'request and cancellation events are recorded once each');
create temporary table deletion_test_request_ids as
  select id from private.account_deletion_requests where user_id = 'a1000000-0000-4000-8000-000000000001';
delete from auth.users where id = 'a1000000-0000-4000-8000-000000000001';
select is((select pg_catalog.count(*) from private.account_deletion_requests where id in (select id from deletion_test_request_ids) and user_id is null), 2::bigint, 'deleting an account anonymizes its retained requests');
select is((select pg_catalog.count(*) from private.account_deletion_events where request_id in (select id from deletion_test_request_ids) and actor_id is null), 3::bigint, 'deleting an account anonymizes retained event actors');

select * from finish();
rollback;
