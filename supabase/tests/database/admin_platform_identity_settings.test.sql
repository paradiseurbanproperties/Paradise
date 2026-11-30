begin;

create extension if not exists pgtap with schema extensions;
select no_plan();

select ok((select relrowsecurity from pg_catalog.pg_class where oid = 'private.platform_identity_settings'::regclass), 'platform identity row has RLS');
select ok((select relrowsecurity from pg_catalog.pg_class where oid = 'private.platform_identity_audit_events'::regclass), 'platform identity history has RLS');
select ok(not has_table_privilege('anon', 'private.platform_identity_settings', 'SELECT'), 'anonymous clients cannot read private settings directly');
select ok(not has_table_privilege('authenticated', 'private.platform_identity_audit_events', 'SELECT,INSERT,UPDATE,DELETE'), 'authenticated clients cannot access identity history directly');
select ok(not has_table_privilege('service_role', 'private.platform_identity_change_requests', 'SELECT,INSERT,UPDATE,DELETE'), 'service role has no direct idempotency-table grant');
select ok(has_function_privilege('anon', 'public.get_public_platform_identity()', 'EXECUTE'), 'anonymous visitors can read the explicit public projection');
select ok(has_function_privilege('authenticated', 'public.get_public_platform_identity()', 'EXECUTE'), 'authenticated visitors can read the explicit public projection');
select ok(not has_function_privilege('anon', 'public.admin_get_platform_identity()', 'EXECUTE'), 'anonymous users cannot call the admin read');
select ok(has_function_privilege('authenticated', 'public.admin_get_platform_identity()', 'EXECUTE'), 'authenticated admin read is guarded inside its RPC');
select ok(not has_function_privilege('service_role', 'public.admin_get_platform_identity()', 'EXECUTE'), 'service role cannot bypass the admin read');
select ok(has_function_privilege('authenticated', 'public.admin_set_platform_identity(text,text,text,uuid)', 'EXECUTE'), 'authenticated writes are guarded inside the admin RPC');
select ok(not has_function_privilege('anon', 'public.admin_set_platform_identity(text,text,text,uuid)', 'EXECUTE'), 'anonymous clients cannot change platform identity');
select ok(not has_function_privilege('service_role', 'public.admin_set_platform_identity(text,text,text,uuid)', 'EXECUTE'), 'service role cannot bypass the admin mutation');
select is((select proconfig from pg_catalog.pg_proc where oid = 'public.get_public_platform_identity()'::regprocedure), array['search_path=""'], 'public projection pins an empty search path');
select is((select proconfig from pg_catalog.pg_proc where oid = 'public.admin_set_platform_identity(text,text,text,uuid)'::regprocedure), array['search_path=""'], 'admin mutation pins an empty search path');
select is((select site_name from private.platform_identity_settings where singleton), 'Paradise', 'migration seeds the configured Paradise brand');
select ok((public.get_public_platform_identity() ? 'siteName') and (public.get_public_platform_identity() ? 'tagline') and (public.get_public_platform_identity() ? 'supportEmail'), 'public projection returns only the documented identity fields');
select ok(not (public.get_public_platform_identity() ? 'updatedBy') and not (public.get_public_platform_identity() ? 'updatedAt'), 'public projection omits administrative metadata');

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
  ('97000000-0000-4000-8000-000000000001', 'identity-admin@example.test', pg_catalog.now(), '{"username":"identity_admin","display_name":"Admin de Identidad","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('97000000-0000-4000-8000-000000000002', 'identity-user@example.test', pg_catalog.now(), '{"username":"identity_user","display_name":"Usuario de Identidad","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}');
insert into public.user_roles (user_id, role)
values ('97000000-0000-4000-8000-000000000001', 'admin');

create temporary table platform_identity_test_state (
  changed_result jsonb,
  replay_result jsonb,
  noop_result jsonb,
  second_result jsonb,
  admin_view jsonb
);
insert into platform_identity_test_state default values;
grant all on platform_identity_test_state to authenticated;

set local role anon;
set local request.jwt.claim.role = 'anon';
set local request.jwt.claims = '{"role":"anon","aal":"aal2"}';
select is(public.get_public_platform_identity()->>'siteName', 'Paradise', 'anonymous visitor reads the public brand without authentication');
select throws_ok($$select public.admin_get_platform_identity()$$, '42501', null, 'anonymous visitor cannot read administrative settings');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '97000000-0000-4000-8000-000000000001';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"97000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
select throws_ok($$select public.admin_get_platform_identity()$$, '42501', null, 'global admin at AAL1 cannot read settings');
select throws_ok($$select public.admin_set_platform_identity('Paradise','AAL1 attempt',null,'97100000-0000-4000-8000-000000000001')$$, '42501', null, 'global admin at AAL1 cannot mutate settings');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '97000000-0000-4000-8000-000000000002';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"97000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal2"}';
select throws_ok($$select public.admin_get_platform_identity()$$, '42501', null, 'regular user cannot read admin settings');
select throws_ok($$select public.admin_set_platform_identity('Paradise','No autorización',null,'97100000-0000-4000-8000-000000000002')$$, '42501', null, 'regular user cannot change settings');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '97000000-0000-4000-8000-000000000001';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"97000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}';
update platform_identity_test_state
set changed_result = public.admin_set_platform_identity(
  'Paradise Circular', 'Dale una segunda vida.', 'AYUDA@PARADISE.EXAMPLE', '97100000-0000-4000-8000-000000000003'
);
update platform_identity_test_state
set replay_result = public.admin_set_platform_identity(
  'Paradise Circular', 'Dale una segunda vida.', 'ayuda@paradise.example', '97100000-0000-4000-8000-000000000003'
);
select throws_ok(
  $$select public.admin_set_platform_identity('Otra marca','Dale una segunda vida.','ayuda@paradise.example','97100000-0000-4000-8000-000000000003')$$,
  '22023', null, 'a request id cannot be reused with a different payload'
);
select throws_ok(
  $$select public.admin_set_platform_identity('Paradise','Tagline','no es un correo','97100000-0000-4000-8000-000000000004')$$,
  '22023', null, 'database rejects malformed public contact email'
);
select throws_ok(
  $$select public.admin_set_platform_identity('   ','Tagline',null,'97100000-0000-4000-8000-000000000005')$$,
  '22023', null, 'database rejects an empty normalized name'
);
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '97000000-0000-4000-8000-000000000001';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"97000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}';
update platform_identity_test_state
set noop_result = public.admin_set_platform_identity(
  'Paradise Circular', 'Dale una segunda vida.', 'ayuda@paradise.example', '97100000-0000-4000-8000-000000000006'
);
update platform_identity_test_state
set second_result = public.admin_set_platform_identity(
  'Paradise Circular', 'Dale una segunda vida. Construye un mejor planeta.', null, '97100000-0000-4000-8000-000000000007'
);
update platform_identity_test_state set admin_view = public.admin_get_platform_identity();
reset role;

select is((select changed_result->>'changed' from platform_identity_test_state), 'true', 'admin change returns changed true');
select is((select replay_result->>'changed' from platform_identity_test_state), 'true', 'same request replays the original response');
select is((select noop_result->>'changed' from platform_identity_test_state), 'false', 'equal settings create an idempotent no-op');
select is((select second_result->'settings'->>'supportEmail' from platform_identity_test_state), null, 'optional official contact may be cleared');
select is((select lower(settings.support_email) from private.platform_identity_settings as settings where singleton), null, 'clearing contact leaves no persisted address');
select is((select noop_result->>'updatedAt' from platform_identity_test_state), (select changed_result->>'updatedAt' from platform_identity_test_state), 'no-op returns the existing update timestamp unchanged');
select is((select count(*)::integer from private.platform_identity_audit_events), 2, 'only two real changes create immutable history');
select is((select count(*)::integer from private.platform_identity_change_requests), 3, 'successful changed and no-op requests are stored once');
select is((select admin_view->'settings'->>'siteName' from platform_identity_test_state), 'Paradise Circular', 'admin read includes the current saved identity');
select ok(not ((select admin_view->'settings' from platform_identity_test_state) ? 'updatedBy'), 'admin identity DTO omits the actor UUID');
select is((select pg_catalog.jsonb_array_length(admin_view->'recentChanges') from platform_identity_test_state), 2, 'admin read returns recent settings history');
select is((public.get_public_platform_identity()->>'siteName'), 'Paradise Circular', 'public projection reflects the saved brand');
select is((public.get_public_platform_identity()->>'supportEmail'), null, 'public projection reflects a cleared contact');
select ok((select admin_view::text not like '%@example.test%' from platform_identity_test_state), 'admin settings history does not expose user account emails');
select throws_ok($$update private.platform_identity_audit_events set changed_at = changed_at$$, '55000', null, 'identity history cannot be updated');
select throws_ok($$delete from private.platform_identity_change_requests$$, '55000', null, 'idempotency history cannot be deleted');

select * from finish();
rollback;
