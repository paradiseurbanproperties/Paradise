begin;

create extension if not exists pgtap with schema extensions;
select no_plan();

select ok((select relrowsecurity from pg_catalog.pg_class where oid = 'private.admin_permission_grants'::regclass), 'delegated permission assignments have RLS enabled');
select ok(not has_table_privilege('authenticated', 'private.admin_permission_grants', 'SELECT'), 'clients cannot read delegated permission assignments directly');
select ok(not has_table_privilege('authenticated', 'private.admin_permission_grants', 'INSERT'), 'clients cannot create delegated permission assignments directly');
select ok(has_function_privilege('authenticated', 'public.get_my_admin_access()', 'EXECUTE'), 'a user may resolve only their own admin access');
select ok(has_function_privilege('authenticated', 'public.admin_list_permission_assignments(text,smallint,integer)', 'EXECUTE'), 'permission directory is guarded by the server-side RPC');
select ok(has_function_privilege('authenticated', 'public.admin_set_user_permission(uuid,text,boolean,text)', 'EXECUTE'), 'permission changes are guarded by the server-side RPC');
select ok(not has_function_privilege('service_role', 'public.admin_set_user_permission(uuid,text,boolean,text)', 'EXECUTE'), 'service role does not receive a permission assignment bypass');

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
  ('94000000-0000-4000-8000-000000000001', 'scope-admin@example.test', pg_catalog.now(), '{"username":"scope_admin","display_name":"Admin de Alcance","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('94000000-0000-4000-8000-000000000002', 'scope-target@example.test', pg_catalog.now(), '{"username":"scope_target","display_name":"Cuenta Objetivo","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('94000000-0000-4000-8000-000000000003', 'scope-unconfirmed@example.test', null, '{"username":"scope_unconfirmed","display_name":"Correo Pendiente","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('94000000-0000-4000-8000-000000000004', 'scope-suspended@example.test', pg_catalog.now(), '{"username":"scope_suspended","display_name":"Cuenta Suspendida","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('94000000-0000-4000-8000-000000000005', 'scope-accounts@example.test', pg_catalog.now(), '{"username":"scope_accounts","display_name":"Operador de Cuentas","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('94000000-0000-4000-8000-000000000006', 'scope-moderation@example.test', pg_catalog.now(), '{"username":"scope_moderation","display_name":"Moderación","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('94000000-0000-4000-8000-000000000007', 'scope-verification@example.test', pg_catalog.now(), '{"username":"scope_verification","display_name":"Verificación","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('94000000-0000-4000-8000-000000000008', 'scope-seller@example.test', pg_catalog.now(), '{"username":"scope_seller","display_name":"Vendedor de Prueba","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('94000000-0000-4000-8000-000000000009', 'scope-applicant@example.test', pg_catalog.now(), '{"username":"scope_applicant","display_name":"Solicitante de Prueba","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}');

insert into public.user_roles (user_id, role)
values ('94000000-0000-4000-8000-000000000001', 'admin');

update private.account_controls
set account_status = 'suspended'
where user_id = '94000000-0000-4000-8000-000000000004';

insert into public.verification_requests (user_id, status, reviewed_at, closed_at) values
  ('94000000-0000-4000-8000-000000000008', 'approved', pg_catalog.now(), pg_catalog.now()),
  ('94000000-0000-4000-8000-000000000009', 'pending_review', null, null);

insert into public.listings (
  id, seller_id, category_id, title, description, physical_condition,
  circularity_type, price_mxn_minor, status
) values (
  '94100000-0000-4000-8000-000000000001',
  '94000000-0000-4000-8000-000000000008',
  (select id from public.categories where slug = 'tecnologia'),
  'Artículo en cola de moderación',
  'Artículo ficticio para validar el alcance de moderación administrativa.',
  'good', 'reused', 25000, 'pending_review'
);

set local role authenticated;
set local request.jwt.claim.sub = '94000000-0000-4000-8000-000000000001';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"94000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
select throws_ok($$select public.admin_list_permission_assignments(null, 25::smallint, 0)$$, '42501', null, 'a full administrator at AAL1 cannot manage permission assignments');
select throws_ok($$select public.admin_set_user_permission('94000000-0000-4000-8000-000000000005', 'accounts', true, 'access_approved')$$, '42501', null, 'permission grants require full administrator AAL2');

set local request.jwt.claims = '{"sub":"94000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}';
select is(public.get_my_admin_access()->>'isFullAdmin', 'true', 'a confirmed active global admin receives full access');
select is((public.get_my_admin_access()->'permissions')::text, '[]', 'global access is distinct from delegated scope assignments');
select is((public.admin_list_permission_assignments(null, 25::smallint, 0)->>'total')::integer, 9, 'global admin can list active and inactive eligible profiles without contact data');
select ok((public.admin_list_permission_assignments(null, 25::smallint, 0)::text not like '%@%'), 'permission directory never returns email addresses');

select is(public.admin_set_user_permission('94000000-0000-4000-8000-000000000005', 'accounts', true, 'access_approved')->>'changed', 'true', 'global admin can grant the accounts scope');
select is(public.admin_set_user_permission('94000000-0000-4000-8000-000000000006', 'moderation', true, 'access_approved')->>'changed', 'true', 'global admin can grant the moderation scope');
select is(public.admin_set_user_permission('94000000-0000-4000-8000-000000000007', 'verification', true, 'access_approved')->>'changed', 'true', 'global admin can grant the verification scope');
select is((public.admin_list_accounts('scope_moderation', null, 25::smallint, 0)->'items'->0->>'isAdmin'), 'true', 'the account directory marks delegated staff accounts as protected');
select is((
  select pg_catalog.count(*)
  from pg_catalog.jsonb_array_elements(public.admin_recent_audit_events(100::smallint, 0)->'items') as item
  where item->>'actorUserId' = '94000000-0000-4000-8000-000000000001'
    and item->>'action' = 'admin_permission_granted'
), 3::bigint, 'each effective permission grant is appended to the audit log');
select is(public.admin_set_user_permission('94000000-0000-4000-8000-000000000006', 'moderation', true, 'access_approved')->>'changed', 'false', 'repeating a grant is idempotent');
select is((
  select pg_catalog.count(*)
  from pg_catalog.jsonb_array_elements(public.admin_recent_audit_events(100::smallint, 0)->'items') as item
  where item->>'actorUserId' = '94000000-0000-4000-8000-000000000001'
    and item->>'action' = 'admin_permission_granted'
), 3::bigint, 'an idempotent grant creates no duplicate audit event');
select throws_ok($$select public.admin_set_user_permission('94000000-0000-4000-8000-000000000001', 'accounts', true, 'access_approved')$$, '42501', null, 'administrators cannot grant permissions to themselves');
select throws_ok($$select public.admin_set_user_permission('94000000-0000-4000-8000-000000000001', 'moderation', false, 'access_removed')$$, '42501', null, 'delegated assignments cannot replace or alter a global administrator');
select throws_ok($$select public.admin_set_user_permission('94000000-0000-4000-8000-000000000002', 'finance', true, 'access_approved')$$, '22023', null, 'unimplemented finance scope cannot be granted');
select throws_ok($$select public.admin_set_user_permission('94000000-0000-4000-8000-000000000003', 'accounts', true, 'access_approved')$$, '42501', null, 'unconfirmed accounts cannot receive administrative scopes');
select throws_ok($$select public.admin_set_user_permission('94000000-0000-4000-8000-000000000004', 'accounts', true, 'access_approved')$$, '42501', null, 'suspended accounts cannot receive administrative scopes');

reset role;
set local role authenticated;
set local request.jwt.claim.sub = '94000000-0000-4000-8000-000000000005';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"94000000-0000-4000-8000-000000000005","role":"authenticated","aal":"aal2"}';
select is(public.get_my_admin_access()->>'isFullAdmin', 'false', 'delegated operators do not become global admins');
select ok(public.get_my_admin_access()->'permissions' @> '["accounts"]'::jsonb, 'delegated operator sees only their own assigned scopes');
select lives_ok($$select public.admin_list_accounts(null, null, 25::smallint, 0)$$, 'accounts scope can read the guarded account directory');
select throws_ok($$select public.admin_dashboard_summary(7::smallint)$$, '42501', null, 'accounts scope cannot see global financial dashboards');
select is(public.admin_set_account_status('94000000-0000-4000-8000-000000000002', 'suspended', 'policy_violation')->>'changed', 'true', 'accounts scope can perform an audited account action');
select is((public.admin_recent_audit_events(100::smallint, 0)->>'total')::integer > 0, true, 'accounts scope can inspect its allowed audit view');
select ok(not exists (
  select 1
  from pg_catalog.jsonb_array_elements(public.admin_recent_audit_events(100::smallint, 0)->'items') as item
  where item->>'action' in ('admin_permission_granted', 'admin_permission_revoked')
), 'accounts scope cannot inspect permission assignment audit details');
select throws_ok($$select public.admin_set_user_permission('94000000-0000-4000-8000-000000000002', 'moderation', true, 'access_approved')$$, '42501', null, 'delegated operators cannot assign permissions');
select throws_ok($$select public.admin_set_account_status('94000000-0000-4000-8000-000000000006', 'suspended', 'policy_violation')$$, '42501', null, 'accounts operators cannot change the status of delegated staff');

reset role;
set local role authenticated;
set local request.jwt.claim.sub = '94000000-0000-4000-8000-000000000006';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"94000000-0000-4000-8000-000000000006","role":"authenticated","aal":"aal1"}';
select is((select pg_catalog.count(*) from public.listings where id = '94100000-0000-4000-8000-000000000001'), 0::bigint, 'AAL1 moderator cannot read the moderation queue');
select throws_ok($$select public.transition_listing('94100000-0000-4000-8000-000000000001', 'approve', null)$$, '42501', null, 'AAL1 moderator cannot approve a listing');
select throws_ok($$select public.admin_dashboard_summary(7::smallint)$$, '42501', null, 'moderator scope cannot see global dashboard metrics');

set local request.jwt.claims = '{"sub":"94000000-0000-4000-8000-000000000006","role":"authenticated","aal":"aal2"}';
select is((public.get_my_admin_access()->'permissions') @> '["moderation"]'::jsonb, true, 'moderator receives only the moderation permission');
select is((select pg_catalog.count(*) from public.listings where id = '94100000-0000-4000-8000-000000000001'), 1::bigint, 'AAL2 moderator can read the pending moderation item');
select is(public.transition_listing('94100000-0000-4000-8000-000000000001', 'approve', null), 'active', 'AAL2 moderator can approve an eligible seller listing');
select throws_ok($$select public.admin_list_accounts(null, null, 25::smallint, 0)$$, '42501', null, 'moderator cannot read account directory');
select throws_ok($$select public.admin_recent_audit_events(25::smallint, 0)$$, '42501', null, 'moderator cannot read the account audit view');

reset role;
set local role authenticated;
set local request.jwt.claim.sub = '94000000-0000-4000-8000-000000000007';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"94000000-0000-4000-8000-000000000007","role":"authenticated","aal":"aal2"}';
select ok(public.get_my_admin_access()->'permissions' @> '["verification"]'::jsonb, 'verification operator receives the verification scope');
select lives_ok($$select public.review_identity_verification((select id from public.verification_requests where user_id = '94000000-0000-4000-8000-000000000009'), 'approved', 'demo_fixture_reviewed')$$, 'AAL2 verification operator can review a different user fictitious request');
select throws_ok($$select public.admin_list_accounts(null, null, 25::smallint, 0)$$, '42501', null, 'verification operator cannot read account directory');
select throws_ok($$select public.admin_dashboard_summary(7::smallint)$$, '42501', null, 'verification operator cannot see global dashboard metrics');

reset role;
set local role authenticated;
set local request.jwt.claim.sub = '94000000-0000-4000-8000-000000000001';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"94000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}';
select is(public.admin_set_user_permission('94000000-0000-4000-8000-000000000005', 'accounts', false, 'access_removed')->>'changed', 'true', 'global admin can revoke a delegated scope');
select is((
  select pg_catalog.count(*)
  from pg_catalog.jsonb_array_elements(public.admin_recent_audit_events(100::smallint, 0)->'items') as item
  where item->>'actorUserId' = '94000000-0000-4000-8000-000000000001'
    and item->>'action' = 'admin_permission_revoked'
), 1::bigint, 'effective permission revocation is audited');
select is(public.admin_set_user_permission('94000000-0000-4000-8000-000000000005', 'accounts', false, 'access_removed')->>'changed', 'false', 'repeated revocation is idempotent');
select throws_ok($$select public.admin_set_user_permission('94000000-0000-4000-8000-000000000005', 'accounts', true, 'access_removed')$$, '22023', null, 'grant reason code cannot describe a removal');

select throws_ok($$update private.admin_permission_grants set permission_code = 'moderation' where user_id = '94000000-0000-4000-8000-000000000006'$$, '42501', null, 'permission grants cannot be edited directly');
reset role;
select throws_ok($$delete from private.admin_audit_events where action_code like 'admin_permission_%'$$, '55000', null, 'permission assignment audit events remain append-only');

select * from finish();
rollback;
