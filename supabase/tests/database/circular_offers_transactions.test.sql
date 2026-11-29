begin;

create extension if not exists pgtap with schema extensions;
select no_plan();

select ok(
  exists (select 1 from pg_catalog.pg_index where indexrelid = pg_catalog.to_regclass('public.offers_parent_conversation_idx') and indisvalid and indpred is not null),
  'parent-offer conversation foreign key has a valid partial index'
);
select ok(
  exists (select 1 from pg_catalog.pg_index where indexrelid = pg_catalog.to_regclass('public.offer_status_history_actor_idx') and indisvalid and indpred is not null),
  'offer-history actor foreign key has a valid partial index'
);
select ok(
  exists (select 1 from pg_catalog.pg_index where indexrelid = pg_catalog.to_regclass('public.transactions_offer_conversation_idx') and indisvalid and indpred is not null),
  'transaction offer/conversation foreign key has a valid partial index'
);
select ok(
  exists (select 1 from pg_catalog.pg_index where indexrelid = pg_catalog.to_regclass('public.transaction_status_history_actor_idx') and indisvalid and indpred is not null),
  'transaction-history actor foreign key has a valid partial index'
);

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
  ('97000000-0000-4000-8000-000000000001', 'offer-seller@example.test', pg_catalog.now(), '{"username":"offer_seller","display_name":"Vendedora Ofertas","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('97000000-0000-4000-8000-000000000002', 'offer-buyer@example.test', pg_catalog.now(), '{"username":"offer_buyer","display_name":"Comprador Ofertas","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('97000000-0000-4000-8000-000000000003', 'offer-buyer-two@example.test', pg_catalog.now(), '{"username":"offer_buyer_two","display_name":"Segunda Compradora","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('97000000-0000-4000-8000-000000000004', 'offer-third@example.test', pg_catalog.now(), '{"username":"offer_third","display_name":"Tercero Ofertas","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('97000000-0000-4000-8000-000000000005', 'offer-admin@example.test', pg_catalog.now(), '{"username":"offer_admin","display_name":"Admin Ofertas","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('97000000-0000-4000-8000-000000000006', 'offer-unverified@example.test', pg_catalog.now(), '{"username":"offer_unverified","display_name":"Pendiente Ofertas","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}');

insert into public.user_roles (user_id, role)
values ('97000000-0000-4000-8000-000000000005', 'admin');

insert into public.verification_requests (user_id, status, reviewed_at, closed_at) values
  ('97000000-0000-4000-8000-000000000001', 'approved', pg_catalog.now(), pg_catalog.now()),
  ('97000000-0000-4000-8000-000000000002', 'approved', pg_catalog.now(), pg_catalog.now()),
  ('97000000-0000-4000-8000-000000000003', 'approved', pg_catalog.now(), pg_catalog.now()),
  ('97000000-0000-4000-8000-000000000004', 'approved', pg_catalog.now(), pg_catalog.now()),
  ('97000000-0000-4000-8000-000000000005', 'approved', pg_catalog.now(), pg_catalog.now());

insert into public.listings (
  id, seller_id, category_id, title, description, physical_condition,
  circularity_type, price_mxn_minor, status
) values
  ('97100000-0000-4000-8000-000000000001', '97000000-0000-4000-8000-000000000001', (select id from public.categories where slug = 'tecnologia'), 'Cámara circular', 'Cámara digital usada lista para una segunda vida.', 'good', 'reused', 420000, 'active'),
  ('97100000-0000-4000-8000-000000000002', '97000000-0000-4000-8000-000000000001', (select id from public.categories where slug = 'tecnologia'), 'Lente restaurado', 'Lente restaurado y revisado para reutilizar.', 'good', 'restored', 250000, 'active'),
  ('97100000-0000-4000-8000-000000000003', '97000000-0000-4000-8000-000000000001', (select id from public.categories where slug = 'hogar'), 'Silla recuperada', 'Silla recuperada y lista para un nuevo hogar.', 'good', 'restored', 180000, 'active'),
  ('97100000-0000-4000-8000-000000000004', '97000000-0000-4000-8000-000000000001', (select id from public.categories where slug = 'libros'), 'Colección circular', 'Colección de libros en buen estado para reutilizar.', 'good', 'reused', 90000, 'active'),
  ('97100000-0000-4000-8000-000000000005', '97000000-0000-4000-8000-000000000001', (select id from public.categories where slug = 'hogar'), 'Mesa reacondicionada', 'Mesa reacondicionada con materiales recuperados.', 'good', 'refurbished', 300000, 'active'),
  ('97100000-0000-4000-8000-000000000006', '97000000-0000-4000-8000-000000000001', (select id from public.categories where slug = 'libros'), 'Atlas reutilizable', 'Atlas reutilizable y conservado para otra persona.', 'good', 'reused', 70000, 'active'),
  ('97100000-0000-4000-8000-000000000007', '97000000-0000-4000-8000-000000000001', (select id from public.categories where slug = 'tecnologia'), 'Radio recuperado', 'Radio recuperado y funcional para reutilizar.', 'fair', 'restored', 110000, 'active'),
  ('97100000-0000-4000-8000-000000000008', '97000000-0000-4000-8000-000000000001', (select id from public.categories where slug = 'hogar'), 'Lámpara circular', 'Lámpara circular reacondicionada para otro hogar.', 'good', 'refurbished', 65000, 'active'),
  ('97100000-0000-4000-8000-000000000009', '97000000-0000-4000-8000-000000000001', (select id from public.categories where slug = 'libros'), 'Manual reutilizado', 'Manual reutilizado y conservado para una nueva lectura.', 'good', 'reused', 35000, 'active');

create temporary table offers_test_state (
  main_conversation_id uuid,
  second_buyer_conversation_id uuid,
  main_offer_id uuid,
  counter_offer_id uuid,
  second_buyer_offer_id uuid,
  main_transaction_id uuid,
  cancel_conversation_id uuid,
  cancel_offer_id uuid,
  cancel_transaction_id uuid,
  restricted_conversation_id uuid,
  restricted_offer_id uuid,
  restricted_transaction_id uuid,
  external_transaction_id uuid,
  external_conversation_id uuid,
  external_offer_id uuid,
  reject_conversation_id uuid,
  reject_offer_id uuid,
  withdraw_conversation_id uuid,
  withdraw_offer_id uuid,
  expired_conversation_id uuid,
  expired_offer_id uuid,
  blocked_conversation_id uuid,
  unverified_conversation_id uuid
);
insert into offers_test_state default values;
grant all on offers_test_state to authenticated;

select ok((select relrowsecurity from pg_catalog.pg_class where oid = 'public.offers'::regclass), 'RLS is enabled on offers');
select ok((select relrowsecurity from pg_catalog.pg_class where oid = 'public.offer_status_history'::regclass), 'RLS is enabled on offer history');
select ok((select relrowsecurity from pg_catalog.pg_class where oid = 'public.transactions'::regclass), 'RLS is enabled on transactions');
select ok((select relrowsecurity from pg_catalog.pg_class where oid = 'public.transaction_status_history'::regclass), 'RLS is enabled on transaction history');
select ok(not has_table_privilege('anon', 'public.offers', 'SELECT'), 'anonymous visitors cannot read offers');
select ok(not has_table_privilege('authenticated', 'public.offers', 'INSERT'), 'clients cannot insert offers directly');
select ok(not has_table_privilege('authenticated', 'public.offers', 'UPDATE'), 'clients cannot edit offers directly');
select ok(not has_table_privilege('authenticated', 'public.transactions', 'INSERT'), 'clients cannot create transactions directly');
select ok(not has_table_privilege('authenticated', 'public.transactions', 'UPDATE'), 'clients cannot alter transactions directly');
select ok(not has_table_privilege('authenticated', 'public.transaction_status_history', 'DELETE'), 'clients cannot delete transaction history');
select ok(not has_function_privilege('anon', 'public.create_listing_offer(uuid,bigint,uuid,uuid)', 'EXECUTE'), 'anonymous visitors cannot submit offers');
select ok(not has_function_privilege('anon', 'public.respond_to_listing_offer(uuid,text)', 'EXECUTE'), 'anonymous visitors cannot accept offers');
select ok(not has_function_privilege('anon', 'public.cancel_market_transaction(uuid)', 'EXECUTE'), 'anonymous visitors cannot cancel transactions');
select ok(not has_function_privilege('anon', 'public.close_listing_externally(uuid,bigint,uuid)', 'EXECUTE'), 'anonymous visitors cannot register external closures');

set local role authenticated;
set local request.jwt.claim.sub = '97000000-0000-4000-8000-000000000002';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"97000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}';
update offers_test_state set main_conversation_id = (
  select conversation_id from public.start_listing_conversation(
    '97100000-0000-4000-8000-000000000001', 'Me interesa la cámara.', '97400000-0000-4000-8000-000000000001'
  )
);
select ok((select main_conversation_id is not null from offers_test_state), 'a verified buyer can open a listing conversation');
select throws_ok(
  $$select public.create_listing_offer((select main_conversation_id from offers_test_state), -1, '97300000-0000-4000-8000-000000000001')$$,
  '22023', null, 'invalid offer amount is rejected'
);
update offers_test_state set main_offer_id = (
  (public.create_listing_offer(main_conversation_id, 350000, '97300000-0000-4000-8000-000000000001')->>'offer_id')::uuid
) where main_conversation_id is not null;
select is((select status from public.offers where id = (select main_offer_id from offers_test_state)), 'pending', 'a verified buyer can submit an offer');
select is((select count(*) from public.offers where conversation_id = (select main_conversation_id from offers_test_state)), 1::bigint, 'one pending offer is stored in the conversation');
select is((select count(*) from public.offer_status_history where offer_id = (select main_offer_id from offers_test_state)), 1::bigint, 'offer creation records its initial status');
select is(
  (public.create_listing_offer((select main_conversation_id from offers_test_state), 350000, '97300000-0000-4000-8000-000000000001')->>'offer_id')::uuid,
  (select main_offer_id from offers_test_state),
  'retrying an identical request returns the original offer'
);
select ok((public.create_listing_offer((select main_conversation_id from offers_test_state), 350000, '97300000-0000-4000-8000-000000000001')->>'idempotent')::boolean, 'an identical offer retry is marked idempotent');
select throws_ok(
  $$select public.create_listing_offer((select main_conversation_id from offers_test_state), 360000, '97300000-0000-4000-8000-000000000001')$$,
  '23505', null, 'an idempotency key cannot be reused with a different payload'
);
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '97000000-0000-4000-8000-000000000003';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"97000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal1"}';
update offers_test_state set second_buyer_conversation_id = (
  select conversation_id from public.start_listing_conversation(
    '97100000-0000-4000-8000-000000000001', 'También me interesa la cámara.', '97400000-0000-4000-8000-000000000002'
  )
);
update offers_test_state set second_buyer_offer_id = (
  (public.create_listing_offer(second_buyer_conversation_id, 340000, '97300000-0000-4000-8000-000000000002')->>'offer_id')::uuid
) where second_buyer_conversation_id is not null;
select is((select count(*) from public.offers), 1::bigint, 'a buyer sees only offers in their own conversation');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '97000000-0000-4000-8000-000000000001';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"97000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
update offers_test_state set counter_offer_id = (
  (public.create_listing_offer(
    main_conversation_id, 380000, '97300000-0000-4000-8000-000000000003', main_offer_id
  )->>'offer_id')::uuid
);
select is((select status from public.offers where id = (select main_offer_id from offers_test_state)), 'countered', 'a counteroffer closes its parent offer');
select is((select status from public.offers where id = (select counter_offer_id from offers_test_state)), 'pending', 'a counteroffer becomes the sole pending offer');
select is((select count(*) from public.offers where conversation_id = (select main_conversation_id from offers_test_state) and status = 'pending'), 1::bigint, 'the conversation has at most one pending offer');
select throws_ok(
  $$select public.respond_to_listing_offer((select counter_offer_id from offers_test_state), 'accept')$$,
  '42501', null, 'the offer sender cannot accept their own proposal'
);
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '97000000-0000-4000-8000-000000000002';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"97000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}';
update offers_test_state set main_transaction_id = (
  (public.respond_to_listing_offer(counter_offer_id, 'accept')->>'transaction_id')::uuid
);
select is((select status from public.offers where id = (select counter_offer_id from offers_test_state)), 'accepted', 'the recipient accepts the pending counteroffer');
select is((select status from public.transactions where id = (select main_transaction_id from offers_test_state)), 'pending_payment', 'acceptance creates a pending payment transaction');
select is((select buyer_id from public.transactions where id = (select main_transaction_id from offers_test_state)), '97000000-0000-4000-8000-000000000002'::uuid, 'the conversation buyer stays the transaction buyer after a seller counteroffer');
select is((select seller_id from public.transactions where id = (select main_transaction_id from offers_test_state)), '97000000-0000-4000-8000-000000000001'::uuid, 'the transaction seller comes from the listing conversation');
select is((select price_mxn_minor from public.transactions where id = (select main_transaction_id from offers_test_state)), 380000::bigint, 'the accepted counteroffer price is stored in MXN minor units');
select is((select listing_price_mxn_minor from public.transactions where id = (select main_transaction_id from offers_test_state)), 420000::bigint, 'the original list price is snapshotted');
select is((select listing_snapshot->>'title' from public.transactions where id = (select main_transaction_id from offers_test_state)), 'Cámara circular', 'the product title is snapshotted from the database');
select is((select status from public.listings where id = '97100000-0000-4000-8000-000000000001'), 'reserved', 'acceptance reserves the listing atomically');
select is((select count(*) from public.transaction_status_history where transaction_id = (select main_transaction_id from offers_test_state)), 1::bigint, 'transaction creation records its initial status');
select is(
  (public.respond_to_listing_offer((select counter_offer_id from offers_test_state), 'accept')->>'transaction_id')::uuid,
  (select main_transaction_id from offers_test_state),
  'repeating acceptance returns the same transaction'
);
select throws_ok(
  $$update public.transactions set listing_snapshot = '{}'::jsonb where id = (select main_transaction_id from offers_test_state)$$,
  '42501', null, 'transaction product and price snapshots are immutable'
);
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '97000000-0000-4000-8000-000000000001';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"97000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
select throws_ok(
  $$select public.respond_to_listing_offer((select second_buyer_offer_id from offers_test_state), 'accept')$$,
  '55000', null, 'a second buyer cannot accept an offer after the first transaction reserves the listing'
);
select is((select count(*) from public.transactions where listing_id = '97100000-0000-4000-8000-000000000001'), 1::bigint, 'only one transaction can reserve a listing');
select is((select status from public.offers where id = (select second_buyer_offer_id from offers_test_state)), 'rejected', 'acceptance closes pending offers for the reserved listing');
select is((select reason_code from public.offer_status_history where offer_id = (select second_buyer_offer_id from offers_test_state) order by changed_at desc, id desc limit 1), 'listing_unavailable', 'losing offers record why they were closed');
select is((select actor_id from public.offer_status_history where offer_id = (select second_buyer_offer_id from offers_test_state) order by changed_at desc, id desc limit 1), null::uuid, 'system closure does not attribute an administrative actor');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '97000000-0000-4000-8000-000000000003';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"97000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal1"}';
update offers_test_state set cancel_conversation_id = (
  select conversation_id from public.start_listing_conversation(
    '97100000-0000-4000-8000-000000000002', 'Quiero negociar el lente.', '97400000-0000-4000-8000-000000000003'
  )
);
update offers_test_state set cancel_offer_id = (
  (public.create_listing_offer(cancel_conversation_id, 210000, '97300000-0000-4000-8000-000000000004')->>'offer_id')::uuid
);
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '97000000-0000-4000-8000-000000000001';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"97000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
update offers_test_state set cancel_transaction_id = (
  (public.respond_to_listing_offer(cancel_offer_id, 'accept')->>'transaction_id')::uuid
);
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '97000000-0000-4000-8000-000000000003';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"97000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal1"}';
select is((public.cancel_market_transaction((select cancel_transaction_id from offers_test_state))->>'status'), 'cancelled', 'either transaction participant can cancel before payment');
select is((select status from public.listings where id = '97100000-0000-4000-8000-000000000002'), 'active', 'cancellation reopens the listing while the seller remains eligible');
select ok((public.cancel_market_transaction((select cancel_transaction_id from offers_test_state))->>'idempotent')::boolean, 'repeating cancellation is idempotent');
select is((select count(*) from public.transaction_status_history where transaction_id = (select cancel_transaction_id from offers_test_state)), 2::bigint, 'cancellation appends a status event');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '97000000-0000-4000-8000-000000000002';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"97000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}';
update offers_test_state set restricted_conversation_id = (
  select conversation_id from public.start_listing_conversation(
    '97100000-0000-4000-8000-000000000004', 'Me interesa la colección.', '97400000-0000-4000-8000-000000000004'
  )
);
update offers_test_state set restricted_offer_id = (
  (public.create_listing_offer(restricted_conversation_id, 80000, '97300000-0000-4000-8000-000000000005')->>'offer_id')::uuid
);
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '97000000-0000-4000-8000-000000000001';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"97000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
update offers_test_state set restricted_transaction_id = (
  (public.respond_to_listing_offer(restricted_offer_id, 'accept')->>'transaction_id')::uuid
);
reset role;

update private.account_controls
set account_status = 'suspended'
where user_id = '97000000-0000-4000-8000-000000000001';
set local role authenticated;
set local request.jwt.claim.sub = '97000000-0000-4000-8000-000000000002';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"97000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}';
select is((public.cancel_market_transaction((select restricted_transaction_id from offers_test_state))->>'listing_status'), 'paused', 'cancellation pauses a listing if the seller is no longer eligible');
reset role;
update private.account_controls
set account_status = 'active'
where user_id = '97000000-0000-4000-8000-000000000001';

set local role authenticated;
set local request.jwt.claim.sub = '97000000-0000-4000-8000-000000000003';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"97000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal1"}';
update offers_test_state set external_conversation_id = (
  select conversation_id from public.start_listing_conversation(
    '97100000-0000-4000-8000-000000000003', 'Me interesa la silla.', '97400000-0000-4000-8000-000000000012'
  )
);
update offers_test_state set external_offer_id = (
  (public.create_listing_offer(external_conversation_id, 145000, '97300000-0000-4000-8000-000000000012')->>'offer_id')::uuid
);
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '97000000-0000-4000-8000-000000000001';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"97000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
update offers_test_state set external_transaction_id = (
  (public.close_listing_externally('97100000-0000-4000-8000-000000000003', 150000, '97300000-0000-4000-8000-000000000006')->>'transaction_id')::uuid
);
select is((select status from public.listings where id = '97100000-0000-4000-8000-000000000003'), 'sold', 'an external closure marks the listing sold');
select is((select status from public.transactions where id = (select external_transaction_id from offers_test_state)), 'externally_closed', 'an external closure has its own terminal status');
select ok((select buyer_id is null and conversation_id is null and offer_id is null from public.transactions where id = (select external_transaction_id from offers_test_state)), 'external closure has no Paradise buyer, conversation, or offer');
select is((select status from public.offers where id = (select external_offer_id from offers_test_state)), 'rejected', 'external closure closes outstanding Paradise offers for the listing');
select is((select reason_code from public.offer_status_history where offer_id = (select external_offer_id from offers_test_state) order by changed_at desc, id desc limit 1), 'listing_unavailable', 'external closure records the system reason in offer history');
select is(
  (public.close_listing_externally('97100000-0000-4000-8000-000000000003', 150000, '97300000-0000-4000-8000-000000000006')->>'transaction_id')::uuid,
  (select external_transaction_id from offers_test_state),
  'external close retries return the original record'
);
select throws_ok(
  $$select public.close_listing_externally('97100000-0000-4000-8000-000000000003', 160000, '97300000-0000-4000-8000-000000000006')$$,
  '23505', null, 'external close idempotency keys reject a changed amount'
);
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '97000000-0000-4000-8000-000000000002';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"97000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}';
update offers_test_state set reject_conversation_id = (
  select conversation_id from public.start_listing_conversation(
    '97100000-0000-4000-8000-000000000005', 'Me interesa la mesa.', '97400000-0000-4000-8000-000000000005'
  )
);
update offers_test_state set reject_offer_id = (
  (public.create_listing_offer(reject_conversation_id, 270000, '97300000-0000-4000-8000-000000000007')->>'offer_id')::uuid
);
reset role;
set local role authenticated;
set local request.jwt.claim.sub = '97000000-0000-4000-8000-000000000001';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"97000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
select is((public.respond_to_listing_offer((select reject_offer_id from offers_test_state), 'reject')->>'status'), 'rejected', 'the recipient can reject an offer');
select is((public.respond_to_listing_offer((select reject_offer_id from offers_test_state), 'reject')->>'idempotent')::boolean, true, 'repeating rejection is idempotent');
select throws_ok(
  $$select public.respond_to_listing_offer((select reject_offer_id from offers_test_state), 'accept')$$,
  '55000', null, 'a rejected offer cannot later be accepted'
);
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '97000000-0000-4000-8000-000000000002';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"97000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}';
update offers_test_state set withdraw_conversation_id = (
  select conversation_id from public.start_listing_conversation(
    '97100000-0000-4000-8000-000000000006', 'Me interesa el atlas.', '97400000-0000-4000-8000-000000000006'
  )
);
update offers_test_state set withdraw_offer_id = (
  (public.create_listing_offer(withdraw_conversation_id, 60000, '97300000-0000-4000-8000-000000000008')->>'offer_id')::uuid
);
select is((public.respond_to_listing_offer((select withdraw_offer_id from offers_test_state), 'withdraw')->>'status'), 'withdrawn', 'the sender can withdraw their pending offer');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '97000000-0000-4000-8000-000000000002';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"97000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}';
update offers_test_state set expired_conversation_id = (
  select conversation_id from public.start_listing_conversation(
    '97100000-0000-4000-8000-000000000007', 'Me interesa el radio.', '97400000-0000-4000-8000-000000000007'
  )
);
update offers_test_state set expired_offer_id = (
  (public.create_listing_offer(expired_conversation_id, 95000, '97300000-0000-4000-8000-000000000009')->>'offer_id')::uuid
);
reset role;
with expiry_time as (select pg_catalog.clock_timestamp() as now)
update public.offers
set created_at = expiry_time.now - interval '2 seconds',
    expires_at = expiry_time.now - interval '1 second'
from expiry_time
where id = (select expired_offer_id from offers_test_state);
set local role authenticated;
set local request.jwt.claim.sub = '97000000-0000-4000-8000-000000000001';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"97000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
select is((public.respond_to_listing_offer((select expired_offer_id from offers_test_state), 'accept')->>'status'), 'expired', 'expired offers are materialized and cannot be accepted');
select is((select status from public.offers where id = (select expired_offer_id from offers_test_state)), 'expired', 'expiration persists in offer history');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '97000000-0000-4000-8000-000000000003';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"97000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal1"}';
update offers_test_state set blocked_conversation_id = (
  select conversation_id from public.start_listing_conversation(
    '97100000-0000-4000-8000-000000000008', 'Me interesa la lámpara.', '97400000-0000-4000-8000-000000000008'
  )
);
reset role;
insert into public.user_blocks (blocker_id, blocked_id)
values ('97000000-0000-4000-8000-000000000001', '97000000-0000-4000-8000-000000000003');
set local role authenticated;
set local request.jwt.claim.sub = '97000000-0000-4000-8000-000000000003';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"97000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal1"}';
select throws_ok(
  $$select public.create_listing_offer((select blocked_conversation_id from offers_test_state), 55000, '97300000-0000-4000-8000-000000000010')$$,
  '42501', null, 'a block prevents offers in either direction'
);
reset role;

with created_conversation as (
  insert into public.conversations (listing_id, buyer_id, seller_id, listing_title_snapshot)
  values (
    '97100000-0000-4000-8000-000000000009',
    '97000000-0000-4000-8000-000000000006',
    '97000000-0000-4000-8000-000000000001',
    'Manual reutilizado'
  )
  returning id
)
update offers_test_state
set unverified_conversation_id = created_conversation.id
from created_conversation;
insert into public.conversation_participants (conversation_id, user_id, participant_role)
select unverified_conversation_id, '97000000-0000-4000-8000-000000000006'::uuid, 'buyer' from offers_test_state
union all
select unverified_conversation_id, '97000000-0000-4000-8000-000000000001'::uuid, 'seller' from offers_test_state;
set local role authenticated;
set local request.jwt.claim.sub = '97000000-0000-4000-8000-000000000006';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"97000000-0000-4000-8000-000000000006","role":"authenticated","aal":"aal1"}';
select throws_ok(
  $$select public.create_listing_offer((select unverified_conversation_id from offers_test_state), 30000, '97300000-0000-4000-8000-000000000011')$$,
  '42501', null, 'a user without approved identity cannot offer'
);
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '97000000-0000-4000-8000-000000000004';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"97000000-0000-4000-8000-000000000004","role":"authenticated","aal":"aal1"}';
select is((select count(*) from public.offers), 0::bigint, 'an unrelated third party cannot read offers');
select is((select count(*) from public.transactions), 0::bigint, 'an unrelated third party cannot read transactions');
select is((select count(*) from public.offer_status_history), 0::bigint, 'an unrelated third party cannot read offer history');
select is((select count(*) from public.transaction_status_history), 0::bigint, 'an unrelated third party cannot read transaction history');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '97000000-0000-4000-8000-000000000005';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"97000000-0000-4000-8000-000000000005","role":"authenticated","aal":"aal2"}';
select is((select count(*) from public.transactions), 0::bigint, 'administrators do not receive global transaction read access');
reset role;

select throws_ok(
  $$update public.transaction_status_history set reason_code = 'external_close' where transaction_id = (select main_transaction_id from offers_test_state)$$,
  '42501', null, 'transaction status history is append-only'
);
select throws_ok(
  $$update public.transactions set listing_snapshot = '{}'::jsonb where id = (select main_transaction_id from offers_test_state)$$,
  '42501', null, 'transaction snapshots cannot be edited by database clients or internal callers'
);

select * from finish();
rollback;
