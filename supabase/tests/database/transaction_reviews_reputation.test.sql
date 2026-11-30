begin;

create extension if not exists pgtap with schema extensions;
select no_plan();

select ok((select relrowsecurity from pg_catalog.pg_class where oid = 'public.reviews'::regclass), 'RLS is enabled on transaction reviews');
select ok((select relrowsecurity from pg_catalog.pg_class where oid = 'public.review_reports'::regclass), 'RLS is enabled on review reports');
select ok((select relrowsecurity from pg_catalog.pg_class where oid = 'public.review_moderation_events'::regclass), 'RLS is enabled on review moderation events');
select ok(not has_table_privilege('anon', 'public.reviews', 'SELECT,INSERT,UPDATE,DELETE'), 'anonymous clients cannot query or mutate review records directly');
select ok(not has_table_privilege('authenticated', 'public.reviews', 'SELECT,INSERT,UPDATE,DELETE'), 'authenticated clients use bounded review RPCs instead of direct table access');
select ok(not has_table_privilege('authenticated', 'public.review_reports', 'INSERT,UPDATE,DELETE'), 'clients cannot mutate report records directly');
select ok(has_column_privilege('authenticated', 'public.review_reports', 'details', 'SELECT'), 'reporters and authorized moderators can read only granted report columns');
select ok(not has_table_privilege('anon', 'public.review_reports', 'SELECT'), 'review reports are not publicly readable');
select ok(not has_table_privilege('authenticated', 'public.review_moderation_events', 'INSERT,UPDATE,DELETE'), 'clients cannot rewrite moderation audit events');
select ok(has_table_privilege('anon', 'public.public_profile_reviews', 'SELECT'), 'public users can read the narrow published review view');
select ok(has_table_privilege('anon', 'public.public_profile_review_stats', 'SELECT'), 'public users can read derived reputation aggregates');
select ok(has_table_privilege('anon', 'public.public_profile_transaction_stats', 'SELECT'), 'public users can read only aggregated transaction counts');
select ok((select reloptions @> array['security_barrier=true'] from pg_catalog.pg_class where oid = 'public.public_profile_reviews'::regclass), 'public review projection uses a security barrier');
select ok((select reloptions @> array['security_barrier=true'] from pg_catalog.pg_class where oid = 'public.public_profile_review_stats'::regclass), 'review aggregates use a security barrier');
select ok((select reloptions @> array['security_barrier=true'] from pg_catalog.pg_class where oid = 'public.public_profile_transaction_stats'::regclass), 'transaction aggregates use a security barrier');
select ok(not exists (
  select 1 from pg_catalog.pg_attribute
  where attrelid = 'public.public_profile_reviews'::regclass
    and attnum > 0 and not attisdropped
    and attname in ('reviewer_id', 'subject_id', 'transaction_id', 'email')
), 'public reviews expose no account or transaction identifiers');
select ok(not exists (
  select 1 from pg_catalog.pg_attribute
  where attrelid = 'public.public_profile_review_stats'::regclass
    and attnum > 0 and not attisdropped
    and attname in ('reviewer_id', 'subject_id', 'transaction_id', 'email')
), 'public review aggregates expose no account or transaction identifiers');
select ok(not has_function_privilege('anon', 'public.submit_transaction_review(uuid,smallint,text)', 'EXECUTE'), 'anonymous users cannot submit transaction reviews');
select ok(has_function_privilege('authenticated', 'public.submit_transaction_review(uuid,smallint,text)', 'EXECUTE'), 'signed-in users can submit through the participant-checked RPC');
select ok(not has_function_privilege('anon', 'public.moderate_transaction_review_report(uuid,text)', 'EXECUTE'), 'anonymous users cannot moderate reports');
select ok(has_function_privilege('authenticated', 'public.moderate_transaction_review_report(uuid,text)', 'EXECUTE'), 'authenticated admins can request moderation subject to AAL2');

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
  ('99000000-0000-4000-8000-000000000001', 'review-seller@example.test', pg_catalog.now(), '{"username":"review_seller","display_name":"Vendedora Reseñas","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('99000000-0000-4000-8000-000000000002', 'review-buyer@example.test', pg_catalog.now(), '{"username":"review_buyer","display_name":"Compradora Reseñas","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('99000000-0000-4000-8000-000000000003', 'review-reporter@example.test', pg_catalog.now(), '{"username":"review_reporter","display_name":"Reportante Reseñas","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('99000000-0000-4000-8000-000000000004', 'review-conflict-admin@example.test', pg_catalog.now(), '{"username":"review_conflict_admin","display_name":"Admin en Conflicto","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('99000000-0000-4000-8000-000000000005', 'review-admin@example.test', pg_catalog.now(), '{"username":"review_admin","display_name":"Admin Reseñas","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}');

insert into public.user_roles (user_id, role) values
  ('99000000-0000-4000-8000-000000000004', 'admin'),
  ('99000000-0000-4000-8000-000000000005', 'admin');

insert into public.verification_requests (user_id, status, reviewed_at, closed_at) values
  ('99000000-0000-4000-8000-000000000001', 'approved', pg_catalog.now(), pg_catalog.now()),
  ('99000000-0000-4000-8000-000000000002', 'approved', pg_catalog.now(), pg_catalog.now()),
  ('99000000-0000-4000-8000-000000000003', 'approved', pg_catalog.now(), pg_catalog.now()),
  ('99000000-0000-4000-8000-000000000004', 'approved', pg_catalog.now(), pg_catalog.now()),
  ('99000000-0000-4000-8000-000000000005', 'approved', pg_catalog.now(), pg_catalog.now());

insert into public.listings (
  id, seller_id, category_id, title, description, physical_condition,
  circularity_type, price_mxn_minor, status
) values
  ('99100000-0000-4000-8000-000000000001', '99000000-0000-4000-8000-000000000001', (select id from public.categories where slug = 'tecnologia'), 'Equipo para reseña', 'Publicación ficticia usada para comprobar opiniones verificadas.', 'good', 'reused', 100000, 'active'),
  ('99100000-0000-4000-8000-000000000002', '99000000-0000-4000-8000-000000000001', (select id from public.categories where slug = 'hogar'), 'Equipo sin completar', 'Publicación ficticia para validar el bloqueo antes de completar.', 'good', 'reused', 50000, 'active');

create temporary table review_test_state (
  completed_conversation uuid,
  completed_transaction uuid,
  pending_conversation uuid,
  pending_transaction uuid,
  seller_review uuid,
  buyer_review uuid,
  reporter_case uuid,
  conflict_case uuid
);
insert into review_test_state default values;
grant all on review_test_state to authenticated, service_role;

set local role authenticated;
set local request.jwt.claim.sub = '99000000-0000-4000-8000-000000000002';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"99000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}';
update review_test_state set completed_conversation = (
  select conversation_id from public.start_listing_conversation(
    '99100000-0000-4000-8000-000000000001', 'Quiero comprar este artículo circular.', '99200000-0000-4000-8000-000000000001'
  )
);
select public.create_listing_offer((select completed_conversation from review_test_state), 100000, '99300000-0000-4000-8000-000000000001');
update review_test_state set pending_conversation = (
  select conversation_id from public.start_listing_conversation(
    '99100000-0000-4000-8000-000000000002', 'Quiero comprar el segundo artículo.', '99200000-0000-4000-8000-000000000002'
  )
);
select public.create_listing_offer((select pending_conversation from review_test_state), 50000, '99300000-0000-4000-8000-000000000002');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '99000000-0000-4000-8000-000000000001';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"99000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
update review_test_state set completed_transaction = (
  (public.respond_to_listing_offer((select id from public.offers where conversation_id = (select completed_conversation from review_test_state)), 'accept')->>'transaction_id')::uuid
), pending_transaction = (
  (public.respond_to_listing_offer((select id from public.offers where conversation_id = (select pending_conversation from review_test_state)), 'accept')->>'transaction_id')::uuid
);
reset role;

set local role service_role;
select public.process_simulated_payment(
  '99000000-0000-4000-8000-000000000002', (select completed_transaction from review_test_state),
  '99400000-0000-4000-8000-000000000001', 'success'
);
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '99000000-0000-4000-8000-000000000001';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"99000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
select public.mark_market_transaction_delivered((select completed_transaction from review_test_state));
reset role;
set local role authenticated;
set local request.jwt.claim.sub = '99000000-0000-4000-8000-000000000002';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"99000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}';
select public.complete_market_transaction((select completed_transaction from review_test_state));
select is((select status from public.transactions where id = (select completed_transaction from review_test_state)), 'completed', 'fixture represents an internally completed transaction');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '99000000-0000-4000-8000-000000000002';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"99000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}';
select throws_ok(
  $$select public.submit_transaction_review((select pending_transaction from review_test_state), 5::smallint, 'Compra excelente y trato cordial.')$$,
  '42501', null, 'a reserved unpaid transaction cannot receive a review'
);
reset role;

set local role service_role;
select public.process_simulated_payment(
  '99000000-0000-4000-8000-000000000002', (select pending_transaction from review_test_state),
  '99400000-0000-4000-8000-000000000002', 'success'
);
reset role;
set local role authenticated;
set local request.jwt.claim.sub = '99000000-0000-4000-8000-000000000001';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"99000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
select public.mark_market_transaction_delivered((select pending_transaction from review_test_state));
reset role;
set local role authenticated;
set local request.jwt.claim.sub = '99000000-0000-4000-8000-000000000002';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"99000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}';
select public.complete_market_transaction((select pending_transaction from review_test_state));
reset role;

select is((select completed_transaction_count from public.public_profile_transaction_stats where profile_username = 'review_seller' and transaction_role = 'seller'), 2::bigint, 'public seller counts derive from internally completed sales');
select is((select completed_transaction_count from public.public_profile_transaction_stats where profile_username = 'review_buyer' and transaction_role = 'buyer'), 2::bigint, 'public buyer counts derive from internally completed purchases');
select ok(not exists (
  select 1 from pg_catalog.pg_attribute
  where attrelid = 'public.public_profile_transaction_stats'::regclass
    and attnum > 0 and not attisdropped
    and attname in ('id', 'transaction_id', 'buyer_id', 'seller_id')
), 'public transaction aggregates reveal no transaction or participant IDs');

set local role authenticated;
set local request.jwt.claim.sub = '99000000-0000-4000-8000-000000000002';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"99000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}';
select throws_ok(
  $$select public.submit_transaction_review((select completed_transaction from review_test_state), 6::smallint, 'Compra excelente y trato cordial.')$$,
  '22023', null, 'ratings outside one through five are rejected'
);
select throws_ok(
  $$select public.submit_transaction_review((select completed_transaction from review_test_state), 5::smallint, 'Malo')$$,
  '22023', null, 'comments shorter than five trimmed characters are rejected'
);
update review_test_state set buyer_review = (
  (public.submit_transaction_review((select completed_transaction from review_test_state), 5::smallint, 'Compra excelente y trato cordial.')->>'review_id')::uuid
);
select is((select count(*) from public.public_profile_reviews where subject_username = 'review_seller'), 0::bigint, 'the first private opinion is not yet public');
select is((select count(*) from public.public_profile_review_stats where profile_username = 'review_seller'), 0::bigint, 'a private opinion does not affect public averages');
select throws_ok(
  $$select public.submit_transaction_review((select completed_transaction from review_test_state), 4::smallint, 'Otra opinión para la misma compra.')$$,
  '23505', null, 'a participant cannot submit a duplicate review for the same transaction'
);
select is((select can_review from public.get_conversation_review_state((select completed_conversation from review_test_state))), false, 'a participant who already reviewed cannot review twice');
select is((select your_review_status from public.get_conversation_review_state((select completed_conversation from review_test_state))), 'active', 'the author can see their own pending-publication review');
select is((select pg_catalog.count(*) from public.get_my_reviews_for_export()), 1::bigint, 'author can export their own review before public release');
select ok(not has_function_privilege('anon', 'public.get_my_reviews_for_export(integer,integer)', 'EXECUTE'), 'anonymous visitors cannot export reviews');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '99000000-0000-4000-8000-000000000001';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"99000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
select is((select can_review from public.get_conversation_review_state((select completed_conversation from review_test_state))), true, 'the other transaction participant can leave the second review');
select is((select pg_catalog.count(*) from public.get_my_reviews_for_export()), 0::bigint, 'the other participant cannot export an unpublished review');
select is((select received_review_id from public.get_conversation_review_state((select completed_conversation from review_test_state))), null::uuid, 'the other participant cannot learn a private rating before the review window opens');
select is((select pg_catalog.count(*) from public.public_profile_reviews where subject_username = 'review_buyer'), 0::bigint, 'the public profile cannot read the other side before double publication');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '99000000-0000-4000-8000-000000000003';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"99000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal1"}';
select is((select pg_catalog.count(*) from public.get_conversation_review_state((select completed_conversation from review_test_state))), 0::bigint, 'a third party cannot read private review state for the conversation');
select throws_ok(
  $$select public.submit_transaction_review((select completed_transaction from review_test_state), 5::smallint, 'No participé en esta compra.')$$,
  '42501', null, 'a third party cannot review a transaction they did not join'
);
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '99000000-0000-4000-8000-000000000001';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"99000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
update review_test_state set seller_review = (
  (public.submit_transaction_review((select completed_transaction from review_test_state), 4::smallint, 'Artículo tal como se describió.')->>'review_id')::uuid
);
select is((select pg_catalog.count(*) from public.public_profile_reviews where subject_username = 'review_seller'), 1::bigint, 'both reviews publish once both participants submit');
select is((select pg_catalog.count(*) from public.public_profile_reviews where subject_username = 'review_buyer'), 1::bigint, 'the second opinion publishes with the first');
select is((select average_rating from public.public_profile_review_stats where profile_username = 'review_seller' and reviewed_as = 'seller'), 5::numeric, 'seller average is derived from public verified reviews');
select is((select five_star_count from public.public_profile_review_stats where profile_username = 'review_seller' and reviewed_as = 'seller'), 1::bigint, 'public stats include the five-star distribution');
select is((select reviewer_username from public.public_profile_reviews where subject_username = 'review_seller'), 'review_buyer', 'public review displays only the reviewer username');
select is((select pg_catalog.count(*) from public.public_profile_reviews where subject_username = 'review_seller' and comment = 'Compra excelente y trato cordial.'), 1::bigint, 'the public review preserves the submitted text');

set local role anon;
select is((select pg_catalog.count(*) from public.public_profile_reviews where subject_username = 'review_seller'), 1::bigint, 'anonymous visitors see only the published review projection');
select is((select review_count from public.public_profile_review_stats where profile_username = 'review_seller' and reviewed_as = 'seller'), 1::bigint, 'anonymous visitors see only the released review aggregate');
select is((select completed_transaction_count from public.public_profile_transaction_stats where profile_username = 'review_seller' and transaction_role = 'seller'), 2::bigint, 'anonymous visitors see completed internal counts only');
select throws_ok($$select id from public.reviews$$, '42501', null, 'anonymous visitors cannot query source review records');
select throws_ok($$select id from public.transactions$$, '42501', null, 'anonymous visitors cannot query source transaction records');
select throws_ok($$select transaction_id from public.transaction_status_history$$, '42501', null, 'anonymous visitors cannot query transaction status history');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '99000000-0000-4000-8000-000000000003';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"99000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal1"}';
select is((select pg_catalog.count(*) from public.public_profile_reviews where subject_username = 'review_seller'), 1::bigint, 'a third party can read the public review projection');
select is((select pg_catalog.count(*) from public.transactions), 0::bigint, 'a third party cannot enumerate private transaction records');
select is((select pg_catalog.count(*) from public.transaction_status_history), 0::bigint, 'a third party cannot enumerate transaction status history');
select throws_ok($$select id from public.reviews$$, '42501', null, 'a third party cannot query private source review records');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '99000000-0000-4000-8000-000000000001';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"99000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
select is((select can_respond from public.get_conversation_review_state((select completed_conversation from review_test_state))), true, 'the reviewed participant can respond after publication');
select throws_ok(
  $$select public.respond_to_transaction_review((select seller_review from review_test_state), 'Respuesta que no me corresponde.')$$,
  '42501', null, 'a reviewer cannot respond to their own review as the subject'
);
select is((public.respond_to_transaction_review((
  select received_review_id from public.get_conversation_review_state((select completed_conversation from review_test_state))
), 'Gracias por compartir tu experiencia.')->>'subject_username'), 'review_seller', 'the reviewed participant can add one public response');
select throws_ok(
  $$select public.respond_to_transaction_review((select received_review_id from public.get_conversation_review_state((select completed_conversation from review_test_state))), 'Intento cambiar la respuesta.')$$,
  '55000', null, 'a public response cannot be edited or replaced'
);
select is((select response from public.public_profile_reviews where subject_username = 'review_seller'), 'Gracias por compartir tu experiencia.', 'a response appears with its public review');

reset role;
set local role authenticated;
set local request.jwt.claim.sub = '99000000-0000-4000-8000-000000000002';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"99000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}';
select public.submit_transaction_review((select pending_transaction from review_test_state), 3::smallint, 'La compra se cerró correctamente.');
reset role;
alter table public.transaction_status_history disable trigger transaction_status_history_append_only;
update public.transaction_status_history
set changed_at = pg_catalog.clock_timestamp() - interval '15 days'
where transaction_id = (select pending_transaction from review_test_state) and new_status = 'completed';
alter table public.transaction_status_history enable trigger transaction_status_history_append_only;
set local role authenticated;
set local request.jwt.claim.sub = '99000000-0000-4000-8000-000000000002';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"99000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}';
select is((select pg_catalog.count(*) from public.public_profile_reviews where subject_username = 'review_seller'), 2::bigint, 'a single review becomes public when its 14-day window closes');
select is((select average_rating from public.public_profile_review_stats where profile_username = 'review_seller' and reviewed_as = 'seller'), 4::numeric, 'seller average includes only published reviews after the delayed release');
select is((select three_star_count from public.public_profile_review_stats where profile_username = 'review_seller' and reviewed_as = 'seller'), 1::bigint, 'delayed publication updates the star distribution');
select throws_ok(
  $$select public.submit_transaction_review((select pending_transaction from review_test_state), 2::smallint, 'Ya pasó la ventana permitida.')$$,
  '55000', null, 'a participant cannot submit after the 14-day review window closes'
);
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '99000000-0000-4000-8000-000000000003';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"99000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal1"}';
update review_test_state set reporter_case = public.report_transaction_review(
  (select buyer_review from review_test_state), 'spam', 'La reseña parece repetitiva.'
);
select throws_ok(
  $$select public.report_transaction_review((select buyer_review from review_test_state), 'other', 'short')$$,
  '22023', null, 'an other report requires enough context'
);
select is((select pg_catalog.count(*) from public.review_reports), 1::bigint, 'the report owner can read their submitted case');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '99000000-0000-4000-8000-000000000004';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"99000000-0000-4000-8000-000000000004","role":"authenticated","aal":"aal2"}';
update review_test_state set conflict_case = public.report_transaction_review(
  (select buyer_review from review_test_state), 'irrelevant', ''
);
select throws_ok(
  $$select public.moderate_transaction_review_report((select conflict_case from review_test_state), 'no_violation')$$,
  '42501', null, 'an administrator cannot review a case they reported'
);
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '99000000-0000-4000-8000-000000000005';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"99000000-0000-4000-8000-000000000005","role":"authenticated","aal":"aal1"}';
select is((select pg_catalog.count(*) from public.review_reports), 0::bigint, 'AAL1 administrators cannot read the moderation queue');
select throws_ok(
  $$select public.moderate_transaction_review_report((select reporter_case from review_test_state), 'review_hidden')$$,
  '42501', null, 'AAL1 administrators cannot resolve review reports'
);
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '99000000-0000-4000-8000-000000000005';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"99000000-0000-4000-8000-000000000005","role":"authenticated","aal":"aal2"}';
select is((select pg_catalog.count(*) from public.review_reports where status = 'open'), 2::bigint, 'an unconflicted AAL2 administrator can read open cases');
select is((public.moderate_transaction_review_report((select reporter_case from review_test_state), 'review_hidden')->>'review_status'), 'hidden', 'an unconflicted AAL2 administrator can hide a reported review');
select is((public.moderate_transaction_review_report((select conflict_case from review_test_state), 'already_hidden')->>'report_status'), 'dismissed', 'a second case can be dismissed once its review is hidden');
select is((select pg_catalog.count(*) from public.public_profile_reviews where subject_username = 'review_seller' and comment = 'Compra excelente y trato cordial.'), 0::bigint, 'moderation immediately removes the hidden review text from the public profile');
select is((select pg_catalog.count(*) from public.review_moderation_events where report_id = (select reporter_case from review_test_state)), 2::bigint, 'submission and moderation decisions are auditable');
select throws_ok(
  $$update public.review_moderation_events set event_type = 'kept' where report_id = (select reporter_case from review_test_state)$$,
  '42501', null, 'moderation audit events are append-only'
);
reset role;

select throws_ok(
  $$update public.reviews set rating = 1 where id = (select buyer_review from review_test_state)$$,
  '42501', null, 'review rating and comment cannot be edited after submission'
);
select throws_ok(
  $$delete from public.review_moderation_events where report_id = (select reporter_case from review_test_state)$$,
  '42501', null, 'moderation audit events cannot be deleted'
);
select * from finish();
rollback;
