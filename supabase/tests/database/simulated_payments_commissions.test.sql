begin;

create extension if not exists pgtap with schema extensions;
select no_plan();

select ok((select relrowsecurity from pg_catalog.pg_class where oid = 'public.commission_rules'::regclass), 'RLS is enabled on commission rules');
select ok((select relrowsecurity from pg_catalog.pg_class where oid = 'public.commissions'::regclass), 'RLS is enabled on commissions');
select ok((select relrowsecurity from pg_catalog.pg_class where oid = 'public.payments'::regclass), 'RLS is enabled on payments');
select ok((select relrowsecurity from pg_catalog.pg_class where oid = 'public.payment_events'::regclass), 'RLS is enabled on payment events');
select ok((select relrowsecurity from pg_catalog.pg_class where oid = 'public.refunds'::regclass), 'RLS is enabled on refunds');
select ok((select relrowsecurity from pg_catalog.pg_class where oid = 'public.financial_ledger'::regclass), 'RLS is enabled on the simulated ledger');
select ok(not has_table_privilege('authenticated', 'public.payments', 'INSERT,UPDATE,DELETE'), 'client roles cannot write payment attempts directly');
select ok(not has_table_privilege('authenticated', 'public.payment_events', 'INSERT,UPDATE,DELETE'), 'client roles cannot write provider events directly');
select ok(not has_table_privilege('authenticated', 'public.commissions', 'INSERT,UPDATE,DELETE'), 'client roles cannot alter commission snapshots');
select ok(not has_table_privilege('authenticated', 'public.financial_ledger', 'SELECT,INSERT,UPDATE,DELETE'), 'clients cannot inspect or mutate ledger entries');
select ok(not has_table_privilege('service_role', 'public.financial_ledger', 'INSERT,UPDATE,DELETE'), 'service role must use the guarded backend RPC instead of direct ledger writes');
select ok(not has_table_privilege('authenticated', 'public.commission_rules', 'INSERT,UPDATE,DELETE'), 'clients cannot alter versioned commission rules');
select ok(not has_function_privilege('anon', 'public.process_simulated_payment(uuid,uuid,uuid,text)', 'EXECUTE'), 'anonymous visitors cannot process simulated payments');
select ok(not has_function_privilege('authenticated', 'public.process_simulated_payment(uuid,uuid,uuid,text)', 'EXECUTE'), 'browser sessions cannot call the service-only payment processor');
select ok(has_function_privilege('service_role', 'public.process_simulated_payment(uuid,uuid,uuid,text)', 'EXECUTE'), 'the server service role can invoke the simulated payment processor');
select ok(not has_function_privilege('authenticated', 'public.refund_simulated_payment(uuid,uuid,uuid)', 'EXECUTE'), 'browser sessions cannot call the service-only refund processor');
select ok(has_function_privilege('service_role', 'public.refund_simulated_payment(uuid,uuid,uuid)', 'EXECUTE'), 'the server service role can invoke simulated refunds');
select ok(not has_function_privilege('anon', 'public.mark_market_transaction_delivered(uuid)', 'EXECUTE'), 'anonymous visitors cannot mark an order delivered');
select ok(has_function_privilege('authenticated', 'public.complete_market_transaction(uuid)', 'EXECUTE'), 'authenticated participants can request transaction completion');
select is((select rate_bps from public.commission_rules order by effective_from desc limit 1), 1000, 'initial commission rule is 10 percent');
select ok(not exists (
  select 1 from information_schema.columns
  where table_schema = 'public' and table_name in ('payments', 'payment_events', 'refunds')
    and column_name ~* '(card|cvv|cvc|pan|bank_account)'
), 'payment schema stores no card or bank account fields');

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
  ('98000000-0000-4000-8000-000000000001', 'finance-seller@example.test', pg_catalog.now(), '{"username":"finance_seller","display_name":"Vendedora Finanzas","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('98000000-0000-4000-8000-000000000002', 'finance-buyer@example.test', pg_catalog.now(), '{"username":"finance_buyer","display_name":"Compradora Finanzas","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('98000000-0000-4000-8000-000000000003', 'finance-third@example.test', pg_catalog.now(), '{"username":"finance_third","display_name":"Tercera Finanzas","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}');

insert into public.verification_requests (user_id, status, reviewed_at, closed_at) values
  ('98000000-0000-4000-8000-000000000001', 'approved', pg_catalog.now(), pg_catalog.now()),
  ('98000000-0000-4000-8000-000000000002', 'approved', pg_catalog.now(), pg_catalog.now()),
  ('98000000-0000-4000-8000-000000000003', 'approved', pg_catalog.now(), pg_catalog.now());

insert into public.listings (
  id, seller_id, category_id, title, description, physical_condition,
  circularity_type, price_mxn_minor, status
) values
  ('98100000-0000-4000-8000-000000000001', '98000000-0000-4000-8000-000000000001', (select id from public.categories where slug = 'tecnologia'), 'Equipo reusado A', 'Equipo usado para probar el pago simulado.', 'good', 'reused', 100000, 'active'),
  ('98100000-0000-4000-8000-000000000002', '98000000-0000-4000-8000-000000000001', (select id from public.categories where slug = 'hogar'), 'Equipo reusado B', 'Equipo usado para probar la entrega.', 'good', 'reused', 10005, 'active'),
  ('98100000-0000-4000-8000-000000000003', '98000000-0000-4000-8000-000000000001', (select id from public.categories where slug = 'libros'), 'Equipo reusado C', 'Equipo usado para probar reintentos.', 'good', 'reused', 5555, 'active'),
  ('98100000-0000-4000-8000-000000000004', '98000000-0000-4000-8000-000000000001', (select id from public.categories where slug = 'hogar'), 'Equipo reusado D', 'Equipo usado para probar cancelación.', 'good', 'reused', 7777, 'active');

create temporary table payment_test_state (
  conversation_a uuid,
  transaction_a uuid,
  payment_a uuid,
  refund_a uuid,
  conversation_b uuid,
  transaction_b uuid,
  payment_b uuid,
  conversation_c uuid,
  transaction_c uuid,
  payment_c uuid,
  conversation_d uuid,
  transaction_d uuid
);
insert into payment_test_state default values;
grant all on payment_test_state to authenticated, service_role;

set local role authenticated;
set local request.jwt.claim.sub = '98000000-0000-4000-8000-000000000002';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"98000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}';
update payment_test_state set conversation_a = (
  select conversation_id from public.start_listing_conversation(
    '98100000-0000-4000-8000-000000000001', 'Quiero comprar el equipo A.', '98200000-0000-4000-8000-000000000001'
  )
);
select public.create_listing_offer((select conversation_a from payment_test_state), 100000, '98300000-0000-4000-8000-000000000001');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '98000000-0000-4000-8000-000000000001';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"98000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
update payment_test_state set transaction_a = (
  (public.respond_to_listing_offer((select id from public.offers where conversation_id = (select conversation_a from payment_test_state)), 'accept')->>'transaction_id')::uuid
);
reset role;

select is((select rate_bps from public.commissions where transaction_id = (select transaction_a from payment_test_state)), 1000, 'commission rule is snapshotted when an internal transaction is created');
select is((select base_amount_mxn_minor from public.commissions where transaction_id = (select transaction_a from payment_test_state)), 100000::bigint, 'commission base uses the agreed amount in cents');
select is((select commission_amount_mxn_minor from public.commissions where transaction_id = (select transaction_a from payment_test_state)), 10000::bigint, '10 percent of 100000 cents is 10000 cents');
select is((select seller_net_mxn_minor from public.commissions where transaction_id = (select transaction_a from payment_test_state)), 90000::bigint, 'seller net is exact integer-cent arithmetic');
select is((select status from public.commissions where transaction_id = (select transaction_a from payment_test_state)), 'pending', 'commission waits for a successful simulated payment');

set local role service_role;
select is((public.process_simulated_payment(
  '98000000-0000-4000-8000-000000000002', (select transaction_a from payment_test_state),
  '98300000-0000-4000-8000-000000000002', 'pending'
)->>'payment_status'), 'pending', 'the server can record a pending simulated payment attempt');
select ok((public.process_simulated_payment(
  '98000000-0000-4000-8000-000000000002', (select transaction_a from payment_test_state),
  '98300000-0000-4000-8000-000000000002', 'pending'
)->>'idempotent')::boolean, 'duplicate pending event delivery is idempotent');
select throws_ok(
  $$select public.process_simulated_payment('98000000-0000-4000-8000-000000000002', (select transaction_a from payment_test_state), '98300000-0000-4000-8000-000000000003', 'success')$$,
  '55000', null, 'a new attempt cannot bypass an existing pending attempt'
);
reset role;
select is((select status from public.transactions where id = (select transaction_a from payment_test_state)), 'pending_payment', 'a pending payment does not advance the commercial transaction');
select is((select pg_catalog.count(*) from public.financial_ledger), 0::bigint, 'pending payments create no financial ledger entries');

set local role service_role;
select is((public.process_simulated_payment(
  '98000000-0000-4000-8000-000000000002', (select transaction_a from payment_test_state),
  '98300000-0000-4000-8000-000000000002', 'success'
)->>'transaction_status'), 'awaiting_delivery', 'a successful simulation advances the transaction to delivery');
reset role;

update payment_test_state set payment_a = (
  select id from public.payments where transaction_id = (select transaction_a from payment_test_state)
);
select is((select status from public.payments where id = (select payment_a from payment_test_state)), 'succeeded', 'payment outcome is persisted by the backend');
select is((select mode from public.payments where id = (select payment_a from payment_test_state)), 'simulated', 'payment is explicitly marked as simulated');
select is((select status from public.commissions where transaction_id = (select transaction_a from payment_test_state)), 'simulated', 'successful simulation marks commission as simulated, not collected');
select is((select status from public.transactions where id = (select transaction_a from payment_test_state)), 'awaiting_delivery', 'successful payment awaits delivery confirmation');
select is((select pg_catalog.count(*) from public.payment_events where payment_id = (select payment_a from payment_test_state)), 2::bigint, 'pending and success outcomes have separate idempotent events');
select is((select pg_catalog.count(*) from public.financial_ledger where payment_id = (select payment_a from payment_test_state)), 3::bigint, 'successful simulation records three balanced ledger entries');
select is((select pg_catalog.sum(case when direction = 'debit' then amount_mxn_minor else -amount_mxn_minor end) from public.financial_ledger where payment_id = (select payment_a from payment_test_state)), 0::numeric, 'simulated ledger debits and credits balance');
select is((select pg_catalog.sum(amount_mxn_minor) from public.financial_ledger where payment_id = (select payment_a from payment_test_state) and account_code = 'simulated_clearing'), 100000::numeric, 'simulated gross volume is separate in clearing account');
select is((select pg_catalog.sum(amount_mxn_minor) from public.financial_ledger where payment_id = (select payment_a from payment_test_state) and account_code = 'simulated_seller_net'), 90000::numeric, 'simulated seller net is posted separately');
select is((select pg_catalog.sum(amount_mxn_minor) from public.financial_ledger where payment_id = (select payment_a from payment_test_state) and account_code = 'simulated_platform_commission'), 10000::numeric, 'simulated platform commission is posted separately');
select ok(not exists (select 1 from public.financial_ledger where payment_id = (select payment_a from payment_test_state) and mode <> 'simulated'), 'ledger rows never claim real funds');

set local role service_role;
select ok((public.process_simulated_payment(
  '98000000-0000-4000-8000-000000000002', (select transaction_a from payment_test_state),
  '98300000-0000-4000-8000-000000000002', 'success'
)->>'idempotent')::boolean, 'duplicate success event does not post another ledger');
select throws_ok(
  $$select public.process_simulated_payment('98000000-0000-4000-8000-000000000003', (select transaction_a from payment_test_state), '98300000-0000-4000-8000-000000000099', 'success')$$,
  '42501', null, 'another user cannot process a buyer transaction');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '98000000-0000-4000-8000-000000000003';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"98000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal1"}';
select is((select pg_catalog.count(*) from public.payments where id = (select payment_a from payment_test_state)), 0::bigint, 'third parties cannot read a payment attempt');
select is((select pg_catalog.count(*) from public.commissions where transaction_id = (select transaction_a from payment_test_state)), 0::bigint, 'third parties cannot read a commission snapshot');
select is((select pg_catalog.count(*) from public.payment_events where payment_id = (select payment_a from payment_test_state)), 0::bigint, 'third parties cannot read provider event history');
reset role;

set local role service_role;
select is((public.refund_simulated_payment(
  '98000000-0000-4000-8000-000000000002', (select transaction_a from payment_test_state),
  '98400000-0000-4000-8000-000000000001'
)->>'status'), 'succeeded', 'buyer can request a full simulated refund before delivery');
reset role;
update payment_test_state set refund_a = (select id from public.refunds where transaction_id = (select transaction_a from payment_test_state));
select is((select status from public.payments where id = (select payment_a from payment_test_state)), 'refunded', 'refund status remains separate on the payment attempt');
select is((select status from public.transactions where id = (select transaction_a from payment_test_state)), 'refunded', 'the commercial transaction records refund separately');
select is((select status from public.commissions where transaction_id = (select transaction_a from payment_test_state)), 'reversed', 'commission is reversed after refund');
select is((select status from public.listings where id = '98100000-0000-4000-8000-000000000001'), 'active', 'refunded listing reopens if its seller remains eligible');
select is((select pg_catalog.count(*) from public.financial_ledger where payment_id = (select payment_a from payment_test_state)), 6::bigint, 'refund adds compensating entries without editing the original ledger');
select is((select pg_catalog.sum(case when direction = 'debit' then amount_mxn_minor else -amount_mxn_minor end) from public.financial_ledger where payment_id = (select payment_a from payment_test_state)), 0::numeric, 'payment and compensating refund entries balance together');
select is((select pg_catalog.count(*) from public.financial_ledger where payment_id = (select payment_a from payment_test_state) and reversal_of is not null), 3::bigint, 'each refund entry references the original payment entry');
set local role service_role;
select ok((public.refund_simulated_payment(
  '98000000-0000-4000-8000-000000000002', (select transaction_a from payment_test_state),
  '98400000-0000-4000-8000-000000000001'
)->>'idempotent')::boolean, 'repeating a refund request is idempotent');
select throws_ok(
  $$select public.refund_simulated_payment('98000000-0000-4000-8000-000000000002', (select transaction_a from payment_test_state), '98400000-0000-4000-8000-000000000002')$$,
  '55000', null, 'a second full refund is not permitted');
reset role;
select is((select pg_catalog.count(*) from public.financial_ledger where payment_id = (select payment_a from payment_test_state)), 6::bigint, 'refund retries do not duplicate ledger postings');

insert into public.commission_rules (id, rate_bps, currency, effective_from, change_reason, created_by)
values (
  '98500000-0000-4000-8000-000000000001', 1500, 'MXN', pg_catalog.clock_timestamp(),
  'admin_rate_change', '98000000-0000-4000-8000-000000000001'
);
select is((select rate_bps from public.commissions where transaction_id = (select transaction_a from payment_test_state)), 1000, 'future rule changes do not alter historical commission snapshots');

set local role authenticated;
set local request.jwt.claim.sub = '98000000-0000-4000-8000-000000000002';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"98000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}';
update payment_test_state set conversation_b = (
  select conversation_id from public.start_listing_conversation(
    '98100000-0000-4000-8000-000000000002', 'Quiero comprar el equipo B.', '98200000-0000-4000-8000-000000000002'
  )
);
select public.create_listing_offer((select conversation_b from payment_test_state), 10005, '98300000-0000-4000-8000-000000000004');
reset role;
set local role authenticated;
set local request.jwt.claim.sub = '98000000-0000-4000-8000-000000000001';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"98000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
update payment_test_state set transaction_b = (
  (public.respond_to_listing_offer((select id from public.offers where conversation_id = (select conversation_b from payment_test_state)), 'accept')->>'transaction_id')::uuid
);
reset role;
select is((select rate_bps from public.commissions where transaction_id = (select transaction_b from payment_test_state)), 1500, 'new transaction uses the currently effective rate');
select is((select commission_amount_mxn_minor from public.commissions where transaction_id = (select transaction_b from payment_test_state)), 1501::bigint, 'commission rounds half-up to the nearest cent');
select is((select seller_net_mxn_minor from public.commissions where transaction_id = (select transaction_b from payment_test_state)), 8504::bigint, 'seller net uses the rounded commission amount');

set local role service_role;
select is((public.process_simulated_payment(
  '98000000-0000-4000-8000-000000000002', (select transaction_b from payment_test_state),
  '98300000-0000-4000-8000-000000000005', 'declined'
)->>'payment_status'), 'failed', 'a declined simulated provider result is recorded as a failed attempt');
reset role;
select is((select status from public.transactions where id = (select transaction_b from payment_test_state)), 'pending_payment', 'a failed attempt does not close its transaction');
select is((select status from public.commissions where transaction_id = (select transaction_b from payment_test_state)), 'pending', 'a failed attempt does not create a commission posting');
set local role service_role;
select is((public.process_simulated_payment(
  '98000000-0000-4000-8000-000000000002', (select transaction_b from payment_test_state),
  '98300000-0000-4000-8000-000000000006', 'success'
)->>'transaction_status'), 'awaiting_delivery', 'a new idempotency key allows retry after a declined attempt');
reset role;
update payment_test_state set payment_b = (
  select id from public.payments where transaction_id = (select transaction_b from payment_test_state) and status = 'succeeded'
);
select is((select pg_catalog.sum(amount_mxn_minor) from public.financial_ledger where payment_id = (select payment_b from payment_test_state) and account_code = 'simulated_platform_commission'), 1501::numeric, 'ledger uses the transaction commission snapshot after a rate change');

set local role authenticated;
set local request.jwt.claim.sub = '98000000-0000-4000-8000-000000000002';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"98000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}';
select throws_ok(
  $$select public.mark_market_transaction_delivered((select transaction_b from payment_test_state))$$,
  '42501', null, 'the buyer cannot claim delivery for the seller'
);
select throws_ok(
  $$select public.complete_market_transaction((select transaction_b from payment_test_state))$$,
  '55000', null, 'buyer cannot complete an order before delivery is marked'
);
reset role;
set local role authenticated;
set local request.jwt.claim.sub = '98000000-0000-4000-8000-000000000001';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"98000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
select is((public.mark_market_transaction_delivered((select transaction_b from payment_test_state))->>'status'), 'delivered', 'seller confirms delivery after successful payment');
select ok((public.mark_market_transaction_delivered((select transaction_b from payment_test_state))->>'idempotent')::boolean, 'repeated delivery confirmation is idempotent');
select throws_ok(
  $$select public.refund_simulated_payment('98000000-0000-4000-8000-000000000002', (select transaction_b from payment_test_state), '98400000-0000-4000-8000-000000000003')$$,
  '42501', null, 'seller cannot invoke the buyer-only refund path'
);
reset role;
set local role authenticated;
set local request.jwt.claim.sub = '98000000-0000-4000-8000-000000000002';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"98000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}';
select is((public.complete_market_transaction((select transaction_b from payment_test_state))->>'status'), 'completed', 'buyer confirms delivered transaction');
select ok((public.complete_market_transaction((select transaction_b from payment_test_state))->>'idempotent')::boolean, 'completion retry is idempotent');
reset role;
select is((select status from public.transactions where id = (select transaction_b from payment_test_state)), 'completed', 'a fully confirmed transaction reaches completed');
select is((select status from public.listings where id = '98100000-0000-4000-8000-000000000002'), 'sold', 'completed transaction marks its listing sold');
select is((select count(*) from public.transaction_status_history where transaction_id = (select transaction_b from payment_test_state)), 5::bigint, 'creation, acceptance, simulated payment, delivery and completion are auditable transitions');

set local role authenticated;
set local request.jwt.claim.sub = '98000000-0000-4000-8000-000000000002';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"98000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}';
update payment_test_state set conversation_c = (
  select conversation_id from public.start_listing_conversation(
    '98100000-0000-4000-8000-000000000003', 'Quiero comprar el equipo C.', '98200000-0000-4000-8000-000000000003'
  )
);
select public.create_listing_offer((select conversation_c from payment_test_state), 5555, '98300000-0000-4000-8000-000000000007');
reset role;
set local role authenticated;
set local request.jwt.claim.sub = '98000000-0000-4000-8000-000000000001';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"98000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
update payment_test_state set transaction_c = (
  (public.respond_to_listing_offer((select id from public.offers where conversation_id = (select conversation_c from payment_test_state)), 'accept')->>'transaction_id')::uuid
);
reset role;
set local role service_role;
select is((public.process_simulated_payment(
  '98000000-0000-4000-8000-000000000002', (select transaction_c from payment_test_state),
  '98300000-0000-4000-8000-000000000008', 'provider_error'
)->>'payment_status'), 'failed', 'unexpected simulator failure is recorded without asserting real payment');
select is((public.process_simulated_payment(
  '98000000-0000-4000-8000-000000000002', (select transaction_c from payment_test_state),
  '98300000-0000-4000-8000-000000000009', 'cancelled'
)->>'payment_status'), 'cancelled', 'a cancelled attempt remains retryable');
select is((public.process_simulated_payment(
  '98000000-0000-4000-8000-000000000002', (select transaction_c from payment_test_state),
  '98300000-0000-4000-8000-000000000010', 'success'
)->>'transaction_status'), 'awaiting_delivery', 'retry after provider error and cancellation can succeed');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '98000000-0000-4000-8000-000000000003';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"98000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal1"}';
update payment_test_state set conversation_d = (
  select conversation_id from public.start_listing_conversation(
    '98100000-0000-4000-8000-000000000004', 'Quiero comprar el equipo D.', '98200000-0000-4000-8000-000000000004'
  )
);
select public.create_listing_offer((select conversation_d from payment_test_state), 7777, '98300000-0000-4000-8000-000000000011');
reset role;
set local role authenticated;
set local request.jwt.claim.sub = '98000000-0000-4000-8000-000000000001';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"98000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
update payment_test_state set transaction_d = (
  (public.respond_to_listing_offer((select id from public.offers where conversation_id = (select conversation_d from payment_test_state)), 'accept')->>'transaction_id')::uuid
);
reset role;
set local role authenticated;
set local request.jwt.claim.sub = '98000000-0000-4000-8000-000000000003';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"98000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal1"}';
select is((public.cancel_market_transaction((select transaction_d from payment_test_state))->>'status'), 'cancelled', 'a reserved transaction can still be cancelled before payment');
reset role;
select is((select status from public.commissions where transaction_id = (select transaction_d from payment_test_state)), 'cancelled', 'cancelled transaction commission is not counted as generated');
select ok(not exists (
  select 1 from public.financial_ledger where transaction_id = (select transaction_d from payment_test_state)
), 'unpaid cancellation creates no ledger entry');

select * from finish();
rollback;
