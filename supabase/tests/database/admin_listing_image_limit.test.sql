begin;

create extension if not exists pgtap with schema extensions;
select no_plan();

select ok((select relrowsecurity from pg_catalog.pg_class where oid = 'private.platform_listing_settings'::regclass), 'listing settings use RLS');
select ok((select relrowsecurity from pg_catalog.pg_class where oid = 'private.platform_listing_setting_audit_events'::regclass), 'listing setting audit uses RLS');
select ok((select relrowsecurity from pg_catalog.pg_class where oid = 'private.platform_listing_setting_change_requests'::regclass), 'listing setting requests use RLS');
select ok(not has_table_privilege('anon', 'private.platform_listing_settings', 'SELECT,INSERT,UPDATE,DELETE'), 'anonymous users cannot access private listing settings');
select ok(not has_table_privilege('authenticated', 'private.platform_listing_setting_audit_events', 'SELECT,INSERT,UPDATE,DELETE'), 'authenticated users cannot access setting history directly');
select ok(not has_table_privilege('service_role', 'private.platform_listing_setting_change_requests', 'SELECT,INSERT,UPDATE,DELETE'), 'service role cannot bypass setting idempotency tables');
select is((select max_listing_images from private.platform_listing_settings where singleton), 10::smallint, 'configuration defaults to the existing hard limit of ten photos');
select ok(has_function_privilege('authenticated', 'public.get_listing_image_limit()', 'EXECUTE'), 'signed-in users can read the single public upload limit');
select ok(not has_function_privilege('anon', 'public.get_listing_image_limit()', 'EXECUTE'), 'anonymous users cannot query signed-in listing settings');
select ok(not has_function_privilege('service_role', 'public.get_listing_image_limit()', 'EXECUTE'), 'service role has no direct public-setting read grant');
select ok(has_function_privilege('authenticated', 'public.admin_get_listing_image_settings()', 'EXECUTE'), 'authenticated users reach a guarded admin settings read');
select ok(not has_function_privilege('anon', 'public.admin_get_listing_image_settings()', 'EXECUTE'), 'anonymous users cannot execute the admin settings read');
select ok(not has_function_privilege('service_role', 'public.admin_get_listing_image_settings()', 'EXECUTE'), 'service role cannot bypass the admin settings read');
select ok(has_function_privilege('authenticated', 'public.admin_set_listing_image_limit(smallint,uuid)', 'EXECUTE'), 'authenticated users reach a guarded admin settings mutation');
select ok(not has_function_privilege('anon', 'public.admin_set_listing_image_limit(smallint,uuid)', 'EXECUTE'), 'anonymous users cannot change the image limit');
select ok(not has_function_privilege('service_role', 'public.admin_set_listing_image_limit(smallint,uuid)', 'EXECUTE'), 'service role cannot bypass the admin image limit mutation');
select ok(has_function_privilege('service_role', 'public.register_listing_image(uuid,uuid,uuid,text,text,integer,integer,integer)', 'EXECUTE'), 'the server can register validated images');
select ok(not has_function_privilege('authenticated', 'public.register_listing_image(uuid,uuid,uuid,text,text,integer,integer,integer)', 'EXECUTE'), 'users cannot call image registration directly');
select ok(has_function_privilege('service_role', 'private.lock_listing_image_limit_for_upload()', 'EXECUTE'), 'only the upload backend can acquire the limit lock');
select ok(not has_function_privilege('authenticated', 'private.lock_listing_image_limit_for_upload()', 'EXECUTE'), 'users cannot directly call the private upload limit helper');
select is((select prosecdef from pg_catalog.pg_proc where oid = 'public.get_listing_image_limit()'::regprocedure), true, 'the public projection reads only its bounded setting through a definer function');
select is((select proconfig from pg_catalog.pg_proc where oid = 'public.admin_set_listing_image_limit(smallint,uuid)'::regprocedure), array['search_path=""'], 'admin mutation pins an empty search path');
select is((select proconfig from pg_catalog.pg_proc where oid = 'public.register_listing_image(uuid,uuid,uuid,text,text,integer,integer,integer)'::regprocedure), array['search_path=""'], 'image registration pins an empty search path');
select is(public.get_listing_image_limit(), 10::smallint, 'authenticated listing limit projection returns one value');

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
  ('97400000-0000-4000-8000-000000000001', 'listing-limit-admin@example.test', pg_catalog.now(), '{"username":"listing_limit_admin","display_name":"Admin de límites","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('97400000-0000-4000-8000-000000000002', 'listing-limit-user@example.test', pg_catalog.now(), '{"username":"listing_limit_user","display_name":"Usuario de límites","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('97400000-0000-4000-8000-000000000003', 'listing-limit-seller@example.test', pg_catalog.now(), '{"username":"listing_limit_seller","display_name":"Vendedor de límites","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}');

insert into public.user_roles (user_id, role)
values ('97400000-0000-4000-8000-000000000001', 'admin');

create temporary table listing_image_limit_test_state (
  admin_view jsonb,
  changed_result jsonb,
  replay_result jsonb,
  noop_result jsonb,
  lowered_result jsonb
);
insert into listing_image_limit_test_state default values;
grant all on listing_image_limit_test_state to authenticated, service_role;

set local role anon;
set local request.jwt.claim.role = 'anon';
set local request.jwt.claims = '{"role":"anon","aal":"aal2"}';
select throws_ok($$select public.admin_get_listing_image_settings()$$, '42501', null, 'anonymous visitor cannot read admin listing settings');
select throws_ok($$select public.admin_set_listing_image_limit(3::smallint, '97500000-0000-4000-8000-000000000001')$$, '42501', null, 'anonymous visitor cannot change listing settings');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '97400000-0000-4000-8000-000000000001';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"97400000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
select throws_ok($$select public.admin_get_listing_image_settings()$$, '42501', null, 'global admin at AAL1 cannot read listing settings');
select throws_ok($$select public.admin_set_listing_image_limit(3::smallint, '97500000-0000-4000-8000-000000000002')$$, '42501', null, 'global admin at AAL1 cannot change listing settings');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '97400000-0000-4000-8000-000000000002';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"97400000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal2"}';
select throws_ok($$select public.admin_get_listing_image_settings()$$, '42501', null, 'regular user cannot read listing settings');
select throws_ok($$select public.admin_set_listing_image_limit(3::smallint, '97500000-0000-4000-8000-000000000003')$$, '42501', null, 'regular user cannot change listing settings');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '97400000-0000-4000-8000-000000000001';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"97400000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}';
update listing_image_limit_test_state set admin_view = public.admin_get_listing_image_settings();
update listing_image_limit_test_state
set changed_result = public.admin_set_listing_image_limit(
  3::smallint, '97500000-0000-4000-8000-000000000004'
);
update listing_image_limit_test_state
set replay_result = public.admin_set_listing_image_limit(
  3::smallint, '97500000-0000-4000-8000-000000000004'
);
select throws_ok(
  $$select public.admin_set_listing_image_limit(4::smallint, '97500000-0000-4000-8000-000000000004')$$,
  '22023', null, 'a request id cannot be reused with a different value'
);
select throws_ok($$select public.admin_set_listing_image_limit(0::smallint, '97500000-0000-4000-8000-000000000005')$$, '22023', null, 'database rejects a zero image limit');
select throws_ok($$select public.admin_set_listing_image_limit(11::smallint, '97500000-0000-4000-8000-000000000006')$$, '22023', null, 'database rejects a limit above the technical maximum');
select throws_ok($$select public.admin_set_listing_image_limit(null::smallint, '97500000-0000-4000-8000-000000000007')$$, '22023', null, 'database rejects a null image limit');
update listing_image_limit_test_state
set noop_result = public.admin_set_listing_image_limit(
  3::smallint, '97500000-0000-4000-8000-000000000008'
);
reset role;

insert into public.listings (
  id, seller_id, category_id, title, description, physical_condition,
  circularity_type, price_mxn_minor, status
) values (
  '97600000-0000-4000-8000-000000000001',
  '97400000-0000-4000-8000-000000000003',
  (select id from public.categories where slug = 'tecnologia'),
  'Artículo para probar el límite',
  'Artículo ficticio usado para verificar el límite configurable de fotos.',
  'good', 'reused', 1000, 'draft'
);

insert into storage.objects (bucket_id, name, owner_id, metadata) values
  ('listing-images', '97400000-0000-4000-8000-000000000003/97600000-0000-4000-8000-000000000001/97700000-0000-4000-8000-000000000001.webp', '97400000-0000-4000-8000-000000000003', '{"mimetype":"image/webp","size":1024}'),
  ('listing-images', '97400000-0000-4000-8000-000000000003/97600000-0000-4000-8000-000000000001/97700000-0000-4000-8000-000000000002.webp', '97400000-0000-4000-8000-000000000003', '{"mimetype":"image/webp","size":1024}'),
  ('listing-images', '97400000-0000-4000-8000-000000000003/97600000-0000-4000-8000-000000000001/97700000-0000-4000-8000-000000000003.webp', '97400000-0000-4000-8000-000000000003', '{"mimetype":"image/webp","size":1024}'),
  ('listing-images', '97400000-0000-4000-8000-000000000003/97600000-0000-4000-8000-000000000001/97700000-0000-4000-8000-000000000004.webp', '97400000-0000-4000-8000-000000000003', '{"mimetype":"image/webp","size":1024}');

set local role service_role;
select is(public.register_listing_image(
  '97400000-0000-4000-8000-000000000003', '97600000-0000-4000-8000-000000000001', '97700000-0000-4000-8000-000000000001',
  '97400000-0000-4000-8000-000000000003/97600000-0000-4000-8000-000000000001/97700000-0000-4000-8000-000000000001.webp', 'Foto 1', 1024, 640, 480
), 0::smallint, 'first image receives position zero');
select is(public.register_listing_image(
  '97400000-0000-4000-8000-000000000003', '97600000-0000-4000-8000-000000000001', '97700000-0000-4000-8000-000000000002',
  '97400000-0000-4000-8000-000000000003/97600000-0000-4000-8000-000000000001/97700000-0000-4000-8000-000000000002.webp', 'Foto 2', 1024, 640, 480
), 1::smallint, 'second image receives position one');
select is(public.register_listing_image(
  '97400000-0000-4000-8000-000000000003', '97600000-0000-4000-8000-000000000001', '97700000-0000-4000-8000-000000000003',
  '97400000-0000-4000-8000-000000000003/97600000-0000-4000-8000-000000000001/97700000-0000-4000-8000-000000000003.webp', 'Foto 3', 1024, 640, 480
), 2::smallint, 'third image reaches the configured limit');
select throws_ok(
  $$select public.register_listing_image('97400000-0000-4000-8000-000000000003','97600000-0000-4000-8000-000000000001','97700000-0000-4000-8000-000000000004','97400000-0000-4000-8000-000000000003/97600000-0000-4000-8000-000000000001/97700000-0000-4000-8000-000000000004.webp','Foto 4',1024,640,480)$$,
  '23514', null, 'database rejects a fourth image even when called directly by the server'
);
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '97400000-0000-4000-8000-000000000001';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"97400000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}';
update listing_image_limit_test_state
set lowered_result = public.admin_set_listing_image_limit(
  2::smallint, '97500000-0000-4000-8000-000000000009'
);
update listing_image_limit_test_state set admin_view = public.admin_get_listing_image_settings();
reset role;

set local role service_role;
select throws_ok(
  $$select public.register_listing_image('97400000-0000-4000-8000-000000000003','97600000-0000-4000-8000-000000000001','97700000-0000-4000-8000-000000000004','97400000-0000-4000-8000-000000000003/97600000-0000-4000-8000-000000000001/97700000-0000-4000-8000-000000000004.webp','Foto 4',1024,640,480)$$,
  '23514', null, 'lowering the limit blocks new uploads above the current value'
);
reset role;

select is((select changed_result->>'changed' from listing_image_limit_test_state), 'true', 'admin setting change returns changed true');
select is((select replay_result->'settings'->>'maxListingImages' from listing_image_limit_test_state), '3', 'same request replays the original configuration');
select is((select noop_result->>'changed' from listing_image_limit_test_state), 'false', 'equal settings remain a no-op');
select is((select noop_result->>'updatedAt' from listing_image_limit_test_state), (select changed_result->>'updatedAt' from listing_image_limit_test_state), 'no-op preserves the settings timestamp');
select is((select lowered_result->'settings'->>'maxListingImages' from listing_image_limit_test_state), '2', 'admin can lower the active limit');
select is((select max_listing_images from private.platform_listing_settings where singleton), 2::smallint, 'database stores the lower configured limit');
select is((select count(*)::integer from public.listing_images where listing_id = '97600000-0000-4000-8000-000000000001'), 3, 'lowering a limit preserves existing image metadata');
select is((select count(*)::integer from private.platform_listing_setting_audit_events), 2, 'only actual changes create audit entries');
select is((select count(*)::integer from private.platform_listing_setting_change_requests), 3, 'successful requests are stored once despite retry');
select is((select admin_view->'settings'->>'maxListingImages' from listing_image_limit_test_state), '2', 'admin read returns the latest setting');
select is((select pg_catalog.jsonb_array_length(admin_view->'recentChanges') from listing_image_limit_test_state), 2, 'admin read returns recent setting history');
select ok((select admin_view::text not like '%@example.test%' from listing_image_limit_test_state), 'admin history does not expose user account emails');
select ok(not ((select admin_view->'settings' from listing_image_limit_test_state) ? 'updatedBy'), 'admin DTO omits actor UUID');
select throws_ok($$update private.platform_listing_setting_audit_events set changed_at = changed_at$$, '55000', null, 'listing setting audit cannot be updated');
select throws_ok($$delete from private.platform_listing_setting_change_requests$$, '55000', null, 'listing setting idempotency records cannot be deleted');

select * from finish();
rollback;
