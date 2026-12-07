begin;

create extension if not exists pgtap with schema extensions;
select no_plan();

select ok((select relrowsecurity from pg_catalog.pg_class where oid = 'private.admin_commission_change_requests'::regclass), 'commission change idempotency records have RLS');
select ok(not has_table_privilege('anon', 'private.admin_commission_change_requests', 'SELECT,INSERT,UPDATE,DELETE'), 'anonymous clients cannot inspect or mutate commission requests');
select ok(not has_table_privilege('authenticated', 'private.admin_commission_change_requests', 'SELECT,INSERT,UPDATE,DELETE'), 'authenticated clients cannot inspect or mutate commission requests');
select ok(not has_table_privilege('service_role', 'private.admin_commission_change_requests', 'SELECT,INSERT,UPDATE,DELETE'), 'service role has no direct commission configuration bypass');
select ok(has_function_privilege('authenticated', 'public.admin_finance_report(timestamp with time zone,timestamp with time zone,text,text,uuid,text,smallint,integer)', 'EXECUTE'), 'authenticated sessions can request a guarded finance report');
select ok(not has_function_privilege('anon', 'public.admin_finance_report(timestamp with time zone,timestamp with time zone,text,text,uuid,text,smallint,integer)', 'EXECUTE'), 'anonymous sessions cannot request a finance report');
select ok(not has_function_privilege('service_role', 'public.admin_finance_report(timestamp with time zone,timestamp with time zone,text,text,uuid,text,smallint,integer)', 'EXECUTE'), 'service role cannot bypass finance report authorization');
select ok(has_function_privilege('authenticated', 'public.admin_set_commission_rate(integer,uuid)', 'EXECUTE'), 'commission changes use an authenticated guarded RPC');
select ok(not has_function_privilege('anon', 'public.admin_set_commission_rate(integer,uuid)', 'EXECUTE'), 'anonymous sessions cannot configure commission');
select ok(not has_function_privilege('service_role', 'public.admin_set_commission_rate(integer,uuid)', 'EXECUTE'), 'service role cannot configure commission');
select is((select prosecdef from pg_catalog.pg_proc where oid = 'public.admin_finance_report(timestamp with time zone,timestamp with time zone,text,text,uuid,text,smallint,integer)'::regprocedure), true, 'finance report runs through a bounded definer RPC');
select is((select proconfig from pg_catalog.pg_proc where oid = 'public.admin_set_commission_rate(integer,uuid)'::regprocedure), array['search_path=""'], 'commission mutation pins an empty search path');
select ok(not has_table_privilege('authenticated', 'public.commission_rules', 'INSERT,UPDATE,DELETE'), 'commission rules remain immutable to client roles');
select ok(not has_table_privilege('authenticated', 'public.financial_ledger', 'SELECT'), 'finance report does not grant direct ledger reads');
select ok((select relrowsecurity from pg_catalog.pg_class where oid = 'private.listing_detail_view_counts'::regclass), 'listing view aggregates are protected by RLS');
select ok(not has_table_privilege('anon', 'private.listing_detail_view_counts', 'SELECT,INSERT,UPDATE,DELETE'), 'anonymous clients cannot read or change view aggregates');
select ok(not has_function_privilege('anon', 'public.service_record_listing_detail_view(uuid)', 'EXECUTE'), 'anonymous clients cannot write view events');
select ok(not has_function_privilege('authenticated', 'public.service_record_listing_detail_view(uuid)', 'EXECUTE'), 'signed-in clients cannot forge view events');
select ok(has_function_privilege('service_role', 'public.service_record_listing_detail_view(uuid)', 'EXECUTE'), 'only the server service can record view events');
select ok(not has_function_privilege('anon', 'public.admin_listing_conversion_summary(smallint)', 'EXECUTE'), 'anonymous clients cannot inspect conversion aggregates');
select ok(has_function_privilege('authenticated', 'public.admin_listing_conversion_summary(smallint)', 'EXECUTE'), 'conversion aggregate uses guarded authenticated access');

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
  ('95000000-0000-4000-8000-000000000001', 'finance-admin@example.test', pg_catalog.now(), '{"username":"finance_admin","display_name":"Admin Finanzas","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('95000000-0000-4000-8000-000000000002', 'finance-seller@example.test', pg_catalog.now(), '{"username":"finance_seller","display_name":"Vendedora Finanzas","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('95000000-0000-4000-8000-000000000003', 'finance-buyer@example.test', pg_catalog.now(), '{"username":"finance_buyer","display_name":"Compradora Finanzas","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('95000000-0000-4000-8000-000000000004', 'finance-unconfirmed@example.test', null, '{"username":"finance_unconfirmed","display_name":"Admin Sin Correo","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('95000000-0000-4000-8000-000000000005', 'finance-delegated@example.test', pg_catalog.now(), '{"username":"finance_delegated","display_name":"Operadora Delegada","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}');

insert into public.user_roles (user_id, role) values
  ('95000000-0000-4000-8000-000000000001', 'admin'),
  ('95000000-0000-4000-8000-000000000004', 'admin');

insert into private.admin_permission_grants (user_id, permission_code, granted_by)
values ('95000000-0000-4000-8000-000000000005', 'accounts', '95000000-0000-4000-8000-000000000001');

insert into public.verification_requests (user_id, status, reviewed_at, closed_at) values
  ('95000000-0000-4000-8000-000000000002', 'approved', pg_catalog.now(), pg_catalog.now()),
  ('95000000-0000-4000-8000-000000000003', 'approved', pg_catalog.now(), pg_catalog.now());

insert into public.listings (
  id, seller_id, category_id, title, description, physical_condition,
  circularity_type, price_mxn_minor, weight_grams, status
) values
  ('95100000-0000-4000-8000-000000000001', '95000000-0000-4000-8000-000000000002', (select id from public.categories where slug = 'tecnologia'), 'Artículo interno de finanzas', 'Fixture sintético para el reporte financiero administrativo.', 'good', 'reused', 100000, 4200, 'active'),
  ('95100000-0000-4000-8000-000000000002', '95000000-0000-4000-8000-000000000002', (select id from public.categories where slug = 'hogar'), 'Artículo externo de finanzas', 'Fixture sintético de cierre externo sin pago Paradise.', 'fair', 'restored', 5000, 8000, 'active'),
  ('95100000-0000-4000-8000-000000000003', '95000000-0000-4000-8000-000000000002', (select id from public.categories where slug = 'hogar'), 'Artículo con disputa de finanzas', 'Fixture sintético para la prueba de disputas activas.', 'good', 'reused', 35000, null, 'active');

create temporary table finance_report_test_state (
  conversation_id uuid,
  transaction_id uuid,
  external_transaction_id uuid,
  offer_id uuid,
  payment_id uuid,
  dispute_transaction_id uuid,
  rate_change jsonb,
  replay jsonb,
  noop jsonb,
  report jsonb
);
insert into finance_report_test_state default values;
grant all on finance_report_test_state to authenticated, service_role;

set local role service_role;
select is(public.service_record_listing_detail_view('95100000-0000-4000-8000-000000000001'), true, 'server records a public active listing detail request');
select is(public.service_record_listing_detail_view('95100000-0000-4000-8000-000000000001'), true, 'repeated detail requests increment the aggregate');
select is(public.service_record_listing_detail_view('00000000-0000-4000-8000-000000000001'), false, 'unknown listing detail is not counted');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '95000000-0000-4000-8000-000000000001';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"95000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
select throws_ok(
  $$select public.admin_set_commission_rate(1250, '95200000-0000-4000-8000-000000000001')$$,
  '42501', null, 'global admin at AAL1 cannot change commission'
);
select throws_ok(
  $$select public.admin_finance_report(pg_catalog.now() - interval '1 day', pg_catalog.now() + interval '1 hour')$$,
  '42501', null, 'global admin at AAL1 cannot read financial reports'
);
select throws_ok(
  $$select public.admin_listing_conversion_summary(30::smallint)$$,
  '42501', null, 'global admin at AAL1 cannot read conversion metrics'
);
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '95000000-0000-4000-8000-000000000004';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"95000000-0000-4000-8000-000000000004","role":"authenticated","aal":"aal2"}';
select throws_ok(
  $$select public.admin_set_commission_rate(1250, '95200000-0000-4000-8000-000000000002')$$,
  '42501', null, 'unconfirmed admin cannot change commission'
);
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '95000000-0000-4000-8000-000000000005';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"95000000-0000-4000-8000-000000000005","role":"authenticated","aal":"aal2"}';
select throws_ok(
  $$select public.admin_finance_report(pg_catalog.now() - interval '1 day', pg_catalog.now() + interval '1 hour')$$,
  '42501', null, 'delegated accounts staff cannot access finance reports'
);
select throws_ok(
  $$select public.admin_listing_conversion_summary(30::smallint)$$,
  '42501', null, 'delegated accounts staff cannot read conversion metrics'
);
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '95000000-0000-4000-8000-000000000003';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"95000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal1"}';
update finance_report_test_state
set conversation_id = (select conversation_id from public.start_listing_conversation(
  '95100000-0000-4000-8000-000000000001',
  'Quiero comprar el artículo de prueba del reporte financiero.',
  '95300000-0000-4000-8000-000000000001'
));
update finance_report_test_state
set offer_id = (public.create_listing_offer(
  conversation_id, 100000, '95300000-0000-4000-8000-000000000002'
)->>'offer_id')::uuid;
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '95000000-0000-4000-8000-000000000002';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"95000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}';
update finance_report_test_state
set transaction_id = (public.respond_to_listing_offer(offer_id, 'accept')->>'transaction_id')::uuid;
reset role;

select is((select rate_bps from public.commissions where transaction_id = (select transaction_id from finance_report_test_state)), 1000, 'transaction snapshots the 10 percent rule before administration changes it');

with snapshot as (
  select pg_catalog.jsonb_build_object(
    'listing_id', listings.id,
    'title', listings.title,
    'category', pg_catalog.jsonb_build_object('id', categories.id, 'name', categories.name)
  ) as value
  from public.listings as listings
  join public.categories as categories on categories.id = listings.category_id
  where listings.id = '95100000-0000-4000-8000-000000000002'
), inserted as (
  insert into public.transactions (
    id, listing_id, buyer_id, seller_id, channel, price_mxn_minor,
    listing_price_mxn_minor, currency, listing_snapshot, client_request_id,
    status, created_at, updated_at
  )
  select '95400000-0000-4000-8000-000000000002', '95100000-0000-4000-8000-000000000002',
    null, '95000000-0000-4000-8000-000000000002', 'external', 5000, 5000,
    'MXN', snapshot.value, '95300000-0000-4000-8000-000000000003',
    'externally_closed', pg_catalog.now(), pg_catalog.now()
  from snapshot
  returning id
)
update finance_report_test_state
set external_transaction_id = (select id from inserted);

set local role authenticated;
set local request.jwt.claim.sub = '95000000-0000-4000-8000-000000000001';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"95000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}';
update finance_report_test_state
set rate_change = public.admin_set_commission_rate(1250, '95200000-0000-4000-8000-000000000001');
update finance_report_test_state
set replay = public.admin_set_commission_rate(1250, '95200000-0000-4000-8000-000000000001');
update finance_report_test_state
set noop = public.admin_set_commission_rate(1250, '95200000-0000-4000-8000-000000000002');
select throws_ok(
  $$select public.admin_set_commission_rate(1500, '95200000-0000-4000-8000-000000000001')$$,
  '22023', null, 'an idempotency key cannot be reused with another rate'
);
select throws_ok(
  $$select public.admin_set_commission_rate(10001, '95200000-0000-4000-8000-000000000003')$$,
  '22023', null, 'commission cannot exceed 100 percent'
);
reset role;
select is((select rate_bps from public.commissions where transaction_id = (select transaction_id from finance_report_test_state)), 1000, 'rate changes do not alter historical snapshots');
select is((select count(*)::integer from public.commission_rules), 2, 'one successful rate change creates one immutable version');
select is((select count(*)::integer from private.admin_audit_events where action_code = 'commission_rule_changed'), 1, 'a real rate change creates exactly one audit event');
select is((select rate_change->>'changed' from finance_report_test_state), 'true', 'a changed rate returns a successful mutation result');
select is((select replay->>'changed' from finance_report_test_state), 'true', 'idempotent replay returns the original mutation result');
select is((select noop->>'changed' from finance_report_test_state), 'false', 'a no-op rate request is stored without another rule');

set local role authenticated;
set local request.jwt.claim.sub = '95000000-0000-4000-8000-000000000001';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"95000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}';
set local role service_role;
select public.process_simulated_payment(
  '95000000-0000-4000-8000-000000000003',
  (select transaction_id from finance_report_test_state),
  '95300000-0000-4000-8000-000000000004',
  'success'
);
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '95000000-0000-4000-8000-000000000002';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"95000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}';
select public.mark_market_transaction_delivered((select transaction_id from finance_report_test_state));
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '95000000-0000-4000-8000-000000000003';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"95000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal1"}';
select public.complete_market_transaction((select transaction_id from finance_report_test_state));
reset role;

alter table finance_report_test_state add column dashboard jsonb;
alter table finance_report_test_state add column conversion jsonb;
set local role authenticated;
set local request.jwt.claim.sub = '95000000-0000-4000-8000-000000000001';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"95000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}';
update finance_report_test_state set dashboard = public.admin_dashboard_summary(7::smallint);
update finance_report_test_state set conversion = public.admin_listing_conversion_summary(7::smallint);
select is((select dashboard #>> '{sales,periodCompletedInternal}' from finance_report_test_state), '1', 'dashboard period total counts the completed internal sale');
select is((select dashboard #>> '{sales,periodGrossMxnMinor}' from finance_report_test_state), '100000', 'dashboard period gross matches immutable internal transaction price');
select is((select pg_catalog.jsonb_array_length(dashboard #> '{sales,periodByCategory}') from finance_report_test_state), 1, 'dashboard period breakdown excludes external closures');
select is((select dashboard #>> '{sales,periodByCategory,0,category}' from finance_report_test_state), 'Tecnología', 'dashboard category uses transaction snapshot');
select is((select dashboard #>> '{sales,periodByCategory,0,completedCount}' from finance_report_test_state), '1', 'dashboard category count reconciles with period total');
select is((select dashboard #>> '{sales,periodByCategory,0,grossMxnMinor}' from finance_report_test_state), '100000', 'dashboard category gross reconciles with period total');
select is((select (select pg_catalog.sum((item->>'completedCount')::bigint) from pg_catalog.jsonb_array_elements(dashboard #> '{sales,periodByCategory}') as item)::text from finance_report_test_state), (select dashboard #>> '{sales,periodCompletedInternal}' from finance_report_test_state), 'sum of category counts equals dashboard total');
select is((select conversion->>'viewRequests' from finance_report_test_state), '2', 'conversion summary counts aggregated listing detail requests');
select is((select conversion->>'completedInternal' from finance_report_test_state), '1', 'conversion summary counts completed internal transactions');
select is((select conversion->>'rateBasisPoints' from finance_report_test_state), '5000', 'conversion ratio uses exact basis points from the aggregated counts');
select is((select (select pg_catalog.sum((item->>'grossMxnMinor')::bigint) from pg_catalog.jsonb_array_elements(dashboard #> '{sales,periodByCategory}') as item)::text from finance_report_test_state), (select dashboard #>> '{sales,periodGrossMxnMinor}' from finance_report_test_state), 'sum of category gross equals dashboard period gross');
select throws_ok(
  $$select public.admin_finance_report(pg_catalog.now(), pg_catalog.now() - interval '1 day')$$,
  '22023', null, 'finance report rejects an inverted range'
);
select throws_ok(
  $$select public.admin_finance_report(pg_catalog.now() - interval '367 days', pg_catalog.now())$$,
  '22023', null, 'finance report range is limited to 366 days'
);
select throws_ok(
  $$select public.admin_finance_report(pg_catalog.now() - interval '1 day', pg_catalog.now() + interval '1 hour', 'disputed')$$,
  '22023', null, 'finance report rejects an unknown state'
);
select throws_ok(
  $$select public.admin_finance_report(pg_catalog.now() - interval '1 day', pg_catalog.now() + interval '1 hour', null, 'private')$$,
  '22023', null, 'finance report rejects an unknown channel'
);

update finance_report_test_state
set report = public.admin_finance_report(
  pg_catalog.now() - interval '1 day', pg_catalog.now() + interval '1 hour',
  null, null, null, null, 25::smallint, 0
);
select is((select report->>'rowCount' from finance_report_test_state), '2', 'report returns the two filtered operations');
select is((select report #>> '{summary,internalCompletedCount}' from finance_report_test_state), '1', 'report counts completed Paradise transactions separately');
select is((select report #>> '{summary,internalGrossMxnMinor}' from finance_report_test_state), '100000', 'internal gross is returned in exact minor units');
select is((select report #>> '{summary,externalClosureCount}' from finance_report_test_state), '1', 'external closures have their own count');
select is((select report #>> '{summary,externalReportedMxnMinor}' from finance_report_test_state), '5000', 'external declared amounts do not enter Paradise gross');
select is((select report #>> '{summary,generatedCommissionMxnMinor}' from finance_report_test_state), '10000', 'reported simulated commission follows its original snapshot');
select is((select report #>> '{summary,commissionPostedNetMxnMinor}' from finance_report_test_state), '10000', 'report totals net commission from balanced ledger entries');
select is((select report #>> '{summary,sellerNetPostedMxnMinor}' from finance_report_test_state), '90000', 'report totals net seller entries from the ledger');
select is((select report->>'currentCommissionRateBps' from finance_report_test_state), '1250', 'report shows the newly effective platform rate separately');
select is((select item->>'commissionRateBps' from finance_report_test_state, pg_catalog.jsonb_array_elements(report->'items') as item where item->>'channel' = 'internal'), '1000', 'transaction row reports its immutable 10 percent snapshot');
select is((select item->>'commissionPostedNetMxnMinor' from finance_report_test_state, pg_catalog.jsonb_array_elements(report->'items') as item where item->>'channel' = 'internal'), '10000', 'transaction row reports net ledger commission');
select is((select item->>'paymentMode' from finance_report_test_state, pg_catalog.jsonb_array_elements(report->'items') as item where item->>'channel' = 'external'), null, 'external closure has no payment mode');
select ok((select report::text not like '%@example.test%' from finance_report_test_state), 'report DTO contains no email address');
select is((select pg_catalog.jsonb_array_length(report->'byCategory') from finance_report_test_state), 1, 'completed-sales breakdown excludes an external closure');
select is((select report #>> '{byCategory,0,category}' from finance_report_test_state), 'Tecnología', 'category breakdown names the completed internal-sale category');
select is((select report #>> '{byCategory,0,completedCount}' from finance_report_test_state), '1', 'category breakdown counts completed internal sales only');
select is((select report #>> '{byCategory,0,grossMxnMinor}' from finance_report_test_state), '100000', 'category gross matches the completed internal transaction');
select is((select report #>> '{byCategory,0,commissionPostedNetMxnMinor}' from finance_report_test_state), '10000', 'category ledger net matches the completed internal transaction');
select is((select pg_catalog.jsonb_array_length(report->'bySeller') from finance_report_test_state), 1, 'report provides a seller-level breakdown without user email');
select is((select report #>> '{bySeller,0,username}' from finance_report_test_state), 'finance_seller', 'seller breakdown identifies only the public username');
select is((select report #>> '{bySeller,0,completedCount}' from finance_report_test_state), '1', 'seller breakdown counts completed internal sales only');
select is((select report #>> '{bySeller,0,grossMxnMinor}' from finance_report_test_state), '100000', 'seller gross matches the completed internal transaction');
select is((select report #>> '{bySeller,0,commissionPostedNetMxnMinor}' from finance_report_test_state), '10000', 'seller ledger net matches the completed internal transaction');
select is((select report #>> '{commissionRules,0,rateBps}' from finance_report_test_state), '1250', 'report includes the latest versioned rule');

select is((select replay->>'ruleId' from finance_report_test_state), (select rate_change->>'ruleId' from finance_report_test_state), 'replay returns the same rule ID');
select is((select noop->>'changed' from finance_report_test_state), 'false', 'a no-op rate request is recorded without creating a rule');

select is((public.admin_recent_audit_events(50::smallint, 0)->'items'->0->>'action'), 'commission_rule_changed', 'admin audit includes the commission change');
select is((public.admin_recent_audit_events(50::smallint, 0)->'items'->0->>'subjectUserId'), null, 'commission audit is not attributed to a user subject');
select is((public.admin_recent_audit_events(50::smallint, 0)->'items'->0->>'previousRateBps'), '1000', 'commission audit records the previous rate');
select is((public.admin_recent_audit_events(50::smallint, 0)->'items'->0->>'newRateBps'), '1250', 'commission audit records the new rate');

reset role;

set local role anon;
set local request.jwt.claim.role = 'anon';
set local request.jwt.claims = '{"role":"anon"}';
select ok(has_function_privilege('anon', 'public.get_circular_impact_summary()', 'EXECUTE'), 'public impact count is available to visitors');
select is(public.get_circular_impact_summary()->>'completedCircularTransactions', '1', 'the completed internal sale is counted once and the external close is excluded');
select is(public.get_circular_impact_summary()->>'reusedListings', '1', 'completed reused article is counted by its immutable snapshot');
select is(public.get_circular_impact_summary()->>'restoredListings', '0', 'the externally closed restored article is not counted');
select is(public.get_circular_impact_summary()->>'reportedWeightItems', '1', 'one completed internal listing has reported weight');
select is(public.get_circular_impact_summary()->>'reportedWeightGrams', '4200', 'weight uses the transaction snapshot and excludes external closure');
select is(public.get_circular_impact_summary() #>> '{byCategory,0,completedCount}', '1', 'category aggregation uses completed internal sales only');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '95000000-0000-4000-8000-000000000002';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"95000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}';
select is(public.get_my_circular_impact_summary()->>'completedSales', '1', 'seller receives one completed circular sale');
select is(public.get_my_circular_impact_summary()->>'completedPurchases', '0', 'seller has no completed circular purchase');
select is(public.get_my_circular_impact_summary()->>'reusedTransactions', '1', 'seller reused count excludes the external closure');
select is(public.get_my_circular_impact_summary()->>'reportedWeightGrams', '4200', 'seller sees reported weight for completed internal transaction');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '95000000-0000-4000-8000-000000000003';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"95000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal1"}';
select is(public.get_my_circular_impact_summary()->>'completedPurchases', '1', 'buyer receives one completed circular purchase');
select is(public.get_my_circular_impact_summary()->>'completedSales', '0', 'buyer has no completed circular sale');
select is(public.get_my_circular_impact_summary()->>'reportedWeightGrams', '4200', 'buyer sees participation in the same reported weight');
reset role;

select ok(not has_function_privilege('anon', 'public.get_my_circular_impact_summary()', 'EXECUTE'), 'personal impact summary is unavailable to visitors');

set local role authenticated;
set local request.jwt.claim.sub = '95000000-0000-4000-8000-000000000003';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"95000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal1"}';
update finance_report_test_state
set dispute_transaction_id = (public.start_protected_listing_purchase(
  '95100000-0000-4000-8000-000000000003', 35000, '95300000-0000-4000-8000-000000000005'
)->>'transaction_id')::uuid;
reset role;

set local role service_role;
select is((public.process_simulated_payment(
  '95000000-0000-4000-8000-000000000003',
  (select dispute_transaction_id from finance_report_test_state),
  '95300000-0000-4000-8000-000000000006', 'success'
)->>'transaction_status'), 'awaiting_delivery', 'a separate transaction remains active for dispute coverage');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '95000000-0000-4000-8000-000000000003';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"95000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal1"}';
select is(public.open_transaction_dispute((select dispute_transaction_id from finance_report_test_state), 'item_not_received', 'El artículo ficticio no llegó al punto de entrega acordado.')->>'status', 'open', 'buyer can open a case on an active internal transaction');
select is(public.open_transaction_dispute((select dispute_transaction_id from finance_report_test_state), 'item_not_received', 'El artículo ficticio no llegó al punto de entrega acordado.')->>'disputeId', public.get_my_transaction_disputes() #>> '{0,disputeId}', 'retry returns the same open dispute');
select is(pg_catalog.jsonb_array_length(public.get_my_transaction_disputes()), 1, 'buyer reads only their dispute case');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '95000000-0000-4000-8000-000000000002';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"95000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}';
select is(pg_catalog.jsonb_array_length(public.get_my_transaction_disputes()), 1, 'seller sees the same case opened by buyer');
select is(public.get_my_transaction_disputes() #>> '{0,reasonCode}', 'item_not_received', 'seller sees the issue reason');
select is(public.get_my_dispute_notifications() #>> '{0,eventCode}', 'opened', 'seller receives a private opening notice');
select is(public.get_my_unread_dispute_notification_count(), 1, 'seller has one unread case notice');
select is(public.mark_my_dispute_notification_read((public.get_my_dispute_notifications() #>> '{0,notificationId}')::uuid), true, 'seller can mark own notice read');
select is(public.mark_my_dispute_notification_read((public.get_my_dispute_notifications() #>> '{0,notificationId}')::uuid), false, 'read marker is idempotent');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '95000000-0000-4000-8000-000000000001';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"95000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}';
select throws_ok(
  $$select public.open_transaction_dispute((select dispute_transaction_id from finance_report_test_state), 'other', 'Soy un tercero y no participé en la venta ficticia.')$$,
  '42501', null, 'nonparticipant admin cannot open a transaction dispute'
);
select is(pg_catalog.jsonb_array_length(public.get_my_transaction_disputes()), 0, 'admin cannot read a participant case through the personal RPC');
select is(pg_catalog.jsonb_array_length(public.get_my_dispute_notifications()), 0, 'unrelated admin cannot read participant notices');
reset role;

select is((select status from public.transactions where id = (select transaction_id from finance_report_test_state)), 'completed', 'opening a dispute does not mutate commercial status');
select is((select pg_catalog.count(*) from private.transaction_dispute_events), 1::bigint, 'one dispute event is recorded despite retry');
select ok(not has_function_privilege('anon', 'public.open_transaction_dispute(uuid,text,text)', 'EXECUTE'), 'visitors cannot open disputes');
alter table finance_report_test_state add column dispute_id uuid;
update finance_report_test_state set dispute_id = (select id from private.transaction_disputes where status = 'open');

set local role authenticated;
set local request.jwt.claim.sub = '95000000-0000-4000-8000-000000000003';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"95000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal1"}';
select throws_ok($$select public.admin_list_transaction_disputes()$$, '42501', null, 'buyer cannot see admin dispute queue');
select throws_ok($$select public.admin_resolve_transaction_dispute((public.get_my_transaction_disputes() #>> '{0,disputeId}')::uuid, 'agreement_recorded')$$, '42501', null, 'buyer cannot resolve own dispute');
reset role;
insert into public.user_roles (user_id, role) values ('95000000-0000-4000-8000-000000000003', 'admin');
set local role authenticated;
set local request.jwt.claim.sub = '95000000-0000-4000-8000-000000000003';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"95000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal2"}';
select is(public.admin_list_transaction_disputes()->>'total', '0', 'admin participant cannot see own case in queue');
select throws_ok($$select public.admin_resolve_transaction_dispute((public.get_my_transaction_disputes() #>> '{0,disputeId}')::uuid, 'agreement_recorded')$$, '42501', null, 'admin participant cannot resolve own case');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '95000000-0000-4000-8000-000000000001';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"95000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
select throws_ok($$select public.admin_list_transaction_disputes()$$, '42501', null, 'AAL1 admin cannot see dispute queue');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '95000000-0000-4000-8000-000000000001';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"95000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}';
select is(public.admin_list_transaction_disputes()->>'total', '1', 'moderator sees one open case');
select is(public.admin_list_transaction_disputes() #>> '{items,0,itemTitle}', 'Artículo con disputa de finanzas', 'queue uses transaction title snapshot');
select is(public.admin_resolve_transaction_dispute((public.admin_list_transaction_disputes() #>> '{items,0,disputeId}')::uuid, 'agreement_recorded')->>'status', 'resolved', 'moderator records resolution');
select is(public.admin_resolve_transaction_dispute((select dispute_id from finance_report_test_state), 'agreement_recorded')->>'changed', 'false', 'resolution retry is idempotent');
select is(public.admin_list_transaction_disputes()->>'total', '0', 'resolved case leaves open queue');
reset role;

select is((select status from public.transactions where id = (select transaction_id from finance_report_test_state)), 'completed', 'resolving a case leaves commercial status unchanged');
select is((select pg_catalog.count(*) from private.transaction_dispute_events), 2::bigint, 'resolution creates one additional event');
select ok(not has_function_privilege('anon', 'public.admin_resolve_transaction_dispute(uuid,text)', 'EXECUTE'), 'anon cannot resolve disputes');
select ok(not has_table_privilege('authenticated', 'private.transaction_dispute_notifications', 'SELECT,INSERT,UPDATE,DELETE'), 'client cannot access private dispute notices directly');

set local role authenticated;
set local request.jwt.claim.sub = '95000000-0000-4000-8000-000000000002';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"95000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}';
select is(public.get_my_transaction_disputes() #>> '{0,status}', 'resolved', 'seller can see the resolution');
select is(public.get_my_dispute_notifications() #>> '{0,eventCode}', 'resolved', 'seller receives resolution notice');
select is(public.get_my_unread_dispute_notification_count(), 1, 'seller has only resolution notice unread');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '95000000-0000-4000-8000-000000000003';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"95000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal1"}';
select is(public.get_my_dispute_notifications() #>> '{0,eventCode}', 'resolved', 'buyer receives resolution notice');
select is(public.get_my_unread_dispute_notification_count(), 1, 'buyer has one unread resolution notice');
reset role;

select * from finish();
rollback;
