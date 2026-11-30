begin;

create extension if not exists pgtap with schema extensions;
select no_plan();

select ok((select relrowsecurity from pg_catalog.pg_class where oid = 'public.profiles'::regclass), 'dashboard source profiles remain protected by RLS');
select ok(not has_table_privilege('anon', 'private.account_controls', 'SELECT'), 'anonymous clients cannot read account controls');
select ok(not has_table_privilege('authenticated', 'private.account_controls', 'SELECT'), 'authenticated clients cannot read account controls');
select ok(has_table_privilege('authenticated', 'public.payments', 'SELECT'), 'payment read access remains available only through participant-scoped RLS');
select ok((select relrowsecurity from pg_catalog.pg_class where oid = 'public.payments'::regclass), 'payment access still has RLS enabled');
select ok(not has_table_privilege('authenticated', 'public.financial_ledger', 'SELECT'), 'dashboard does not grant direct access to the financial ledger');
select ok(not has_function_privilege('anon', 'public.admin_dashboard_summary(smallint)', 'EXECUTE'), 'anonymous clients cannot execute the admin summary');
select ok(has_function_privilege('authenticated', 'public.admin_dashboard_summary(smallint)', 'EXECUTE'), 'authenticated clients can request a summary subject to the DB guard');
select ok(not has_function_privilege('service_role', 'public.admin_dashboard_summary(smallint)', 'EXECUTE'), 'the dashboard summary is not a service-role data export');
select is((select prosecdef from pg_catalog.pg_proc where oid = 'public.admin_dashboard_summary(smallint)'::regprocedure), true, 'summary runs through a bounded definer function');
select is((select proconfig from pg_catalog.pg_proc where oid = 'public.admin_dashboard_summary(smallint)'::regprocedure), array['search_path=""'], 'summary pins an empty search path');

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
  ('92000000-0000-4000-8000-000000000001', 'dashboard-admin@example.test', pg_catalog.now(), '{"username":"dashboard_admin","display_name":"Admin Dashboard","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('92000000-0000-4000-8000-000000000002', 'dashboard-suspended@example.test', pg_catalog.now(), '{"username":"dashboard_suspended","display_name":"Admin Suspendido","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('92000000-0000-4000-8000-000000000003', 'dashboard-buyer@example.test', pg_catalog.now(), '{"username":"dashboard_buyer","display_name":"Comprador Dashboard","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('92000000-0000-4000-8000-000000000004', 'dashboard-seller@example.test', pg_catalog.now(), '{"username":"dashboard_seller","display_name":"Vendedor Dashboard","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('92000000-0000-4000-8000-000000000005', 'dashboard-reporter@example.test', pg_catalog.now(), '{"username":"dashboard_reporter","display_name":"Reportante Dashboard","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('92000000-0000-4000-8000-000000000006', 'dashboard-unconfirmed@example.test', null, '{"username":"dashboard_pending","display_name":"Admin Sin Confirmar","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}');

insert into public.user_roles (user_id, role) values
  ('92000000-0000-4000-8000-000000000001', 'admin'),
  ('92000000-0000-4000-8000-000000000002', 'admin'),
  ('92000000-0000-4000-8000-000000000006', 'admin');

update private.account_controls
set account_status = 'suspended'
where user_id = '92000000-0000-4000-8000-000000000002';

insert into public.verification_requests (user_id, status, reviewed_at, closed_at) values
  ('92000000-0000-4000-8000-000000000003', 'approved', pg_catalog.now(), pg_catalog.now()),
  ('92000000-0000-4000-8000-000000000004', 'approved', pg_catalog.now(), pg_catalog.now()),
  ('92000000-0000-4000-8000-000000000005', 'approved', pg_catalog.now(), pg_catalog.now()),
  ('92000000-0000-4000-8000-000000000006', 'pending_review', null, null);

insert into public.listings (
  id, seller_id, category_id, title, description, physical_condition,
  circularity_type, price_mxn_minor, status
) values
  ('92100000-0000-4000-8000-000000000001', '92000000-0000-4000-8000-000000000004', (select id from public.categories where slug = 'tecnologia'), 'Artículo dashboard vendido', 'Fixture ficticio para probar estadísticas agregadas de Paradise.', 'good', 'reused', 100000, 'active'),
  ('92100000-0000-4000-8000-000000000002', '92000000-0000-4000-8000-000000000004', (select id from public.categories where slug = 'hogar'), 'Artículo dashboard reportable', 'Fixture ficticio para probar el conteo de reportes abiertos.', 'fair', 'restored', 50000, 'active'),
  ('92100000-0000-4000-8000-000000000003', '92000000-0000-4000-8000-000000000004', (select id from public.categories where slug = 'libros'), 'Artículo dashboard en revisión', 'Fixture ficticio para probar la cola de moderación.', 'good', 'reused', 20000, 'pending_review');

create temporary table dashboard_test_state (
  conversation_id uuid,
  offer_id uuid,
  transaction_id uuid,
  summary jsonb
);
insert into dashboard_test_state default values;
grant all on dashboard_test_state to authenticated, service_role;

set local role authenticated;
set local request.jwt.claim.sub = '92000000-0000-4000-8000-000000000003';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"92000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal1"}';
update dashboard_test_state
set conversation_id = (
  select conversation_id
  from public.start_listing_conversation(
    '92100000-0000-4000-8000-000000000001',
    'Quiero comprar el artículo ficticio del dashboard.',
    '92200000-0000-4000-8000-000000000001'
  )
);
update dashboard_test_state
set offer_id = (public.create_listing_offer(
  conversation_id, 100000, '92300000-0000-4000-8000-000000000001'
)->>'offer_id')::uuid;
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '92000000-0000-4000-8000-000000000004';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"92000000-0000-4000-8000-000000000004","role":"authenticated","aal":"aal1"}';
update dashboard_test_state
set transaction_id = (public.respond_to_listing_offer(offer_id, 'accept')->>'transaction_id')::uuid;
reset role;

set local role service_role;
select is((public.process_simulated_payment(
  '92000000-0000-4000-8000-000000000003', (select transaction_id from dashboard_test_state),
  '92300000-0000-4000-8000-000000000002', 'success'
)->>'mode'), 'simulated', 'the fixture transaction uses the academic payment simulator');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '92000000-0000-4000-8000-000000000004';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"92000000-0000-4000-8000-000000000004","role":"authenticated","aal":"aal1"}';
select public.mark_market_transaction_delivered(transaction_id) from dashboard_test_state;
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '92000000-0000-4000-8000-000000000003';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"92000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal1"}';
select public.complete_market_transaction(transaction_id) from dashboard_test_state;
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '92000000-0000-4000-8000-000000000005';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"92000000-0000-4000-8000-000000000005","role":"authenticated","aal":"aal1"}';
select public.submit_listing_report('92100000-0000-4000-8000-000000000002', 'unsafe_item', '');
reset role;

set local role anon;
set local request.jwt.claim.role = 'anon';
set local request.jwt.claims = '{"role":"anon","aal":"aal1"}';
select throws_ok($$select public.admin_dashboard_summary(30::smallint)$$, '42501', null, 'anonymous users cannot execute the summary');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '92000000-0000-4000-8000-000000000001';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"92000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
select throws_ok($$select public.admin_dashboard_summary(30::smallint)$$, '42501', null, 'admin at AAL1 cannot view platform metrics');

set local request.jwt.claim.sub = '92000000-0000-4000-8000-000000000003';
set local request.jwt.claims = '{"sub":"92000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal2"}';
select throws_ok($$select public.admin_dashboard_summary(30::smallint)$$, '42501', null, 'verified regular users cannot view platform metrics');

set local request.jwt.claim.sub = '92000000-0000-4000-8000-000000000002';
set local request.jwt.claims = '{"sub":"92000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal2"}';
select throws_ok($$select public.admin_dashboard_summary(30::smallint)$$, '42501', null, 'suspended admins cannot view platform metrics');

set local request.jwt.claim.sub = '92000000-0000-4000-8000-000000000006';
set local request.jwt.claims = '{"sub":"92000000-0000-4000-8000-000000000006","role":"authenticated","aal":"aal2"}';
select throws_ok($$select public.admin_dashboard_summary(30::smallint)$$, '42501', null, 'admin access requires a confirmed email');

set local request.jwt.claim.sub = '92000000-0000-4000-8000-000000000001';
set local request.jwt.claims = '{"sub":"92000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}';
update dashboard_test_state set summary = public.admin_dashboard_summary(30::smallint);

select is((select summary #>> '{users,total}' from dashboard_test_state), '6', 'summary returns aggregate user count');
select is((select summary #>> '{users,active}' from dashboard_test_state), '5', 'summary counts active accounts');
select is((select summary #>> '{users,suspended}' from dashboard_test_state), '1', 'summary counts suspended accounts');
select is((select summary #>> '{users,verified}' from dashboard_test_state), '3', 'summary counts latest approved verifications');
select is((select summary #>> '{users,verificationPending}' from dashboard_test_state), '1', 'summary counts pending identity reviews');
select is((select summary #>> '{listings,total}' from dashboard_test_state), '3', 'summary counts all listings');
select is((select summary #>> '{listings,active}' from dashboard_test_state), '1', 'summary counts active listings');
select is((select summary #>> '{listings,pendingReview}' from dashboard_test_state), '1', 'summary counts the moderation queue');
select is((select summary #>> '{listings,sold}' from dashboard_test_state), '1', 'summary counts a listing sold through a completed transaction');
select is((select summary #>> '{sales,completedInternal}' from dashboard_test_state), '1', 'summary counts completed internal transactions');
select is((select summary #>> '{sales,completedInternalGrossMxnMinor}' from dashboard_test_state), '100000', 'summary reports completed gross sales as integer minor units');
select is((select summary #>> '{sales,closedExternal}' from dashboard_test_state), '0', 'external closures remain separate from internal sales');
select is((select summary #>> '{simulatedFinance,paymentSucceededCount}' from dashboard_test_state), '1', 'summary labels successful payments as simulated');
select is((select summary #>> '{simulatedFinance,commissionGeneratedMxnMinor}' from dashboard_test_state), '10000', 'summary reports the 10 percent simulated commission in minor units');
select is((select (summary #>> '{simulatedFinance,currentCommissionRateBps}')::integer from dashboard_test_state), 1000, 'summary reports the current commission configuration');
select is((select summary #>> '{simulatedFinance,realCollectionConfigured}' from dashboard_test_state), 'false', 'summary does not imply that real money is collected');
select is((select summary #>> '{reports,openListings}' from dashboard_test_state), '1', 'summary counts open listing reports');
select is((select summary #>> '{reports,openReviews}' from dashboard_test_state), '0', 'summary reports the empty review queue');
select is((select jsonb_array_length(summary->'dailySales') from dashboard_test_state), 30, 'summary returns the full selected date series');
select is((select sum((daily.day->>'completedCount')::integer) from dashboard_test_state cross join lateral jsonb_array_elements(summary->'dailySales') as daily(day)), 1::bigint, 'daily series includes the completed transaction once');
select is((select (summary->>'periodDays')::integer from dashboard_test_state), 30, 'summary echoes the validated date range');
select is((select summary->>'conversionRateAvailable' from dashboard_test_state), 'false', 'unmeasured conversion remains explicitly unavailable');
select ok((select summary #>> '{popularCategories,0,activeListings}' = '1' from dashboard_test_state), 'popular category aggregation includes the active category count');
select ok((select summary::text not like '%@%' from dashboard_test_state), 'summary contains no user email addresses');
select ok((select summary::text !~* '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}' from dashboard_test_state), 'summary contains no user or transaction identifiers');
select ok((select summary->>'generatedAt' is not null from dashboard_test_state), 'summary includes a server-generated timestamp');
select throws_ok($$select public.admin_dashboard_summary(6::smallint)$$, '22023', null, 'summary rejects periods shorter than seven days');
select throws_ok($$select public.admin_dashboard_summary(91::smallint)$$, '22023', null, 'summary rejects periods longer than ninety days');
select throws_ok($$select public.admin_dashboard_summary(null::smallint)$$, '22023', null, 'summary rejects a null date range');

select * from finish();
rollback;
