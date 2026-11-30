begin;

create extension if not exists pgtap with schema extensions;
select no_plan();

select ok((select relrowsecurity from pg_catalog.pg_class where oid = 'private.admin_audit_events'::regclass), 'administrative audit records have RLS enabled');
select ok(not has_table_privilege('anon', 'private.admin_audit_events', 'SELECT'), 'anonymous clients cannot read audit records');
select ok(not has_table_privilege('authenticated', 'private.admin_audit_events', 'SELECT'), 'authenticated clients cannot read audit records directly');
select ok(not has_table_privilege('service_role', 'private.admin_audit_events', 'SELECT'), 'service role has no direct audit export grant');
select ok(not has_table_privilege('authenticated', 'private.account_controls', 'UPDATE'), 'clients cannot directly change account status');
select ok(not has_function_privilege('anon', 'public.admin_list_accounts(text,text,smallint,integer)', 'EXECUTE'), 'anonymous clients cannot list accounts');
select ok(has_function_privilege('authenticated', 'public.admin_list_accounts(text,text,smallint,integer)', 'EXECUTE'), 'authenticated account list is guarded inside the RPC');
select ok(not has_function_privilege('service_role', 'public.admin_list_accounts(text,text,smallint,integer)', 'EXECUTE'), 'service role cannot export the account directory');
select ok(has_function_privilege('authenticated', 'public.admin_set_account_status(uuid,text,text)', 'EXECUTE'), 'authenticated account mutation delegates to a guarded RPC');
select ok(not has_function_privilege('anon', 'public.admin_set_account_status(uuid,text,text)', 'EXECUTE'), 'anonymous users cannot change account status');
select ok(not has_function_privilege('service_role', 'public.admin_set_account_status(uuid,text,text)', 'EXECUTE'), 'service role cannot bypass the account status RPC authorization');
select ok(has_function_privilege('authenticated', 'public.admin_recent_audit_events(smallint,integer)', 'EXECUTE'), 'authenticated audit reads use the guarded RPC');
select ok(not has_function_privilege('anon', 'public.admin_recent_audit_events(smallint,integer)', 'EXECUTE'), 'anonymous users cannot read admin audit');
select is((select prosecdef from pg_catalog.pg_proc where oid = 'public.admin_set_account_status(uuid,text,text)'::regprocedure), true, 'account status mutation is a bounded definer function');
select is((select proconfig from pg_catalog.pg_proc where oid = 'public.admin_set_account_status(uuid,text,text)'::regprocedure), array['search_path=""'], 'account mutation pins an empty search path');
select is((select prosecdef from pg_catalog.pg_proc where oid = 'public.admin_list_accounts(text,text,smallint,integer)'::regprocedure), true, 'directory RPC uses controlled server-side access');
select is((select proconfig from pg_catalog.pg_proc where oid = 'public.admin_recent_audit_events(smallint,integer)'::regprocedure), array['search_path=""'], 'audit RPC pins an empty search path');

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
  ('93000000-0000-4000-8000-000000000001', 'audit-admin@example.test', pg_catalog.now(), '{"username":"audit_admin","display_name":"Admin de Auditoría","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('93000000-0000-4000-8000-000000000002', 'audit-target@example.test', pg_catalog.now(), '{"username":"audit_target","display_name":"Cuenta Objetivo","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('93000000-0000-4000-8000-000000000003', 'audit-second-admin@example.test', pg_catalog.now(), '{"username":"audit_admin_two","display_name":"Segunda Administradora","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('93000000-0000-4000-8000-000000000004', 'audit-unconfirmed@example.test', null, '{"username":"audit_unconfirmed","display_name":"Cuenta Sin Correo","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('93000000-0000-4000-8000-000000000005', 'audit-closed@example.test', pg_catalog.now(), '{"username":"audit_closed","display_name":"Cuenta Cerrada","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}');

insert into public.user_roles (user_id, role) values
  ('93000000-0000-4000-8000-000000000001', 'admin'),
  ('93000000-0000-4000-8000-000000000003', 'admin');

update private.account_controls
set account_status = 'closed'
where user_id = '93000000-0000-4000-8000-000000000005';

set local role anon;
set local request.jwt.claim.role = 'anon';
set local request.jwt.claims = '{"role":"anon","aal":"aal2"}';
select throws_ok($$select public.admin_list_accounts(null, null, 25::smallint, 0)$$, '42501', null, 'anonymous user is denied the directory');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '93000000-0000-4000-8000-000000000001';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"93000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
select throws_ok($$select public.admin_list_accounts(null, null, 25::smallint, 0)$$, '42501', null, 'admin at AAL1 cannot list accounts');
select throws_ok($$select public.admin_recent_audit_events(50::smallint, 0)$$, '42501', null, 'admin at AAL1 cannot read audit events');
select throws_ok($$select public.admin_set_account_status('93000000-0000-4000-8000-000000000002', 'suspended', 'policy_violation')$$, '42501', null, 'admin at AAL1 cannot change account state');

set local request.jwt.claim.sub = '93000000-0000-4000-8000-000000000002';
set local request.jwt.claims = '{"sub":"93000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal2"}';
select throws_ok($$select public.admin_list_accounts(null, null, 25::smallint, 0)$$, '42501', null, 'regular user cannot list accounts');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '93000000-0000-4000-8000-000000000004';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"93000000-0000-4000-8000-000000000004","role":"authenticated","aal":"aal2"}';
select throws_ok($$select public.admin_recent_audit_events(50::smallint, 0)$$, '42501', null, 'unconfirmed admin cannot inspect audit events');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '93000000-0000-4000-8000-000000000001';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"93000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}';

select is((public.admin_list_accounts('cuenta', null, 10::smallint, 0)->>'total'), '3', 'directory searches public display names by literal prefix');
select is((public.admin_list_accounts('audit_target', null, 10::smallint, 0)->'items'->0->>'accountStatus'), 'active', 'directory returns the private account state through its guarded RPC');
select is((public.admin_list_accounts('audit_target', null, 10::smallint, 0)->'items'->0->>'verificationStatus'), 'unverified', 'directory distinguishes accounts without identity review');
select is((public.admin_list_accounts('audit_target', null, 10::smallint, 0)->'items'->0->>'emailConfirmed'), 'true', 'directory exposes only email confirmation state, not the address');
select is((public.admin_list_accounts('%%', null, 10::smallint, 0)->>'total'), '0', 'directory escapes wildcard characters in search');
select is((public.admin_list_accounts(null, 'closed', 10::smallint, 0)->>'total'), '1', 'directory can filter terminal closed accounts');
select ok((public.admin_list_accounts('audit_target', null, 10::smallint, 0)::text not like '%@%'), 'directory response omits email addresses');
select ok((public.admin_list_accounts('audit_target', null, 10::smallint, 0)::text not like '%verification_documents%'), 'directory response contains no identity document metadata');
select throws_ok($$select public.admin_list_accounts('a', null, 10::smallint, 0)$$, '22023', null, 'one-character searches are rejected');
select throws_ok($$select public.admin_list_accounts(null, 'deleted', 10::smallint, 0)$$, '22023', null, 'unknown account state filters are rejected');
select throws_ok($$select public.admin_list_accounts(null, null, 51::smallint, 0)$$, '22023', null, 'directory page size is bounded');
select throws_ok($$select public.admin_list_accounts(null, null, 10::smallint, 5001)$$, '22023', null, 'directory offset is bounded');

select is((public.admin_set_account_status(
  '93000000-0000-4000-8000-000000000002', 'suspended', 'policy_violation'
)->>'changed'), 'true', 'admin can suspend a regular account with an enumerated reason');
select is((public.admin_set_account_status(
  '93000000-0000-4000-8000-000000000002', 'suspended', 'policy_violation'
)->>'changed'), 'false', 'repeating the same state is idempotent and creates no duplicate event');
select throws_ok($$select public.admin_set_account_status('93000000-0000-4000-8000-000000000001', 'suspended', 'policy_violation')$$, '42501', null, 'administrator cannot suspend own account');
select throws_ok($$select public.admin_set_account_status('93000000-0000-4000-8000-000000000003', 'suspended', 'policy_violation')$$, '42501', null, 'administrative role changes require a separate workflow');
select throws_ok($$select public.admin_set_account_status('93000000-0000-4000-8000-000000000005', 'suspended', 'policy_violation')$$, '55000', null, 'terminal closed account requires the privacy workflow');
select throws_ok($$select public.admin_set_account_status('93000000-0000-4000-8000-000000000002', 'closed', 'user_request')$$, '22023', null, 'account closure is not conflated with temporary controls');
select throws_ok($$select public.admin_set_account_status('93000000-0000-4000-8000-000000000002', 'restricted', 'free text')$$, '22023', null, 'free-form audit reasons are rejected');
select throws_ok($$select public.admin_set_account_status('93000000-0000-4000-8000-000000000002', null, 'policy_violation')$$, '22023', null, 'null status is rejected');
select throws_ok($$select public.admin_set_account_status('93000000-0000-4000-8000-000000000002', 'active', 'policy_violation')$$, '22023', null, 'reactivation requires an approved reason code');
select is((public.admin_set_account_status(
  '93000000-0000-4000-8000-000000000002', 'active', 'appeal_approved'
)->>'status'), 'active', 'approved appeal can restore an account');

select is((
  select pg_catalog.count(*)::text
  from pg_catalog.jsonb_array_elements(public.admin_recent_audit_events(50::smallint, 0)->'items') as item
  where item->>'subjectUserId' = '93000000-0000-4000-8000-000000000002'
), '2', 'audit records only the target account effective status changes');
select ok(exists (
  select 1
  from pg_catalog.jsonb_array_elements(public.admin_recent_audit_events(50::smallint, 0)->'items') as item
  where item->>'subjectUserId' = '93000000-0000-4000-8000-000000000002'
    and item->>'newStatus' = 'active'
    and item->>'reasonCode' = 'appeal_approved'
), 'audit captures the controlled reactivation reason');
select ok(exists (
  select 1
  from pg_catalog.jsonb_array_elements(public.admin_recent_audit_events(50::smallint, 0)->'items') as item
  where item->>'subjectUserId' = '93000000-0000-4000-8000-000000000002'
    and item->>'previousStatus' = 'active'
    and item->>'newStatus' = 'suspended'
), 'audit captures the prior and new account state');
select ok((public.admin_recent_audit_events(50::smallint, 0)::text not like '%@%'), 'audit response contains no email addresses');
select ok((public.admin_recent_audit_events(50::smallint, 0)::text not like '%raw_user_meta_data%'), 'audit response excludes Auth metadata');
select throws_ok($$select public.admin_recent_audit_events(101::smallint, 0)$$, '22023', null, 'audit page size is bounded');
select throws_ok($$select public.admin_recent_audit_events(50::smallint, -1)$$, '22023', null, 'audit offset cannot be negative');

reset role;
select throws_ok($$update private.admin_audit_events set outcome = 'failure'$$, '55000', null, 'audit event updates are rejected by the append-only trigger');
select throws_ok($$delete from private.admin_audit_events$$, '55000', null, 'audit event deletion is rejected by the append-only trigger');

select * from finish();
rollback;
