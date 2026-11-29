begin;

create extension if not exists pgtap with schema extensions;
select plan(54);

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
  ('80000000-0000-4000-8000-000000000001', 'report-seller@example.test', pg_catalog.now(), '{"username":"report_seller","display_name":"Vendedora Reporte","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('80000000-0000-4000-8000-000000000002', 'reporter-one@example.test', pg_catalog.now(), '{"username":"reporter_one","display_name":"Reportante Uno","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('80000000-0000-4000-8000-000000000003', 'reporter-two@example.test', pg_catalog.now(), '{"username":"reporter_two","display_name":"Reportante Dos","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('80000000-0000-4000-8000-000000000004', 'report-moderator@example.test', pg_catalog.now(), '{"username":"report_moderator","display_name":"Moderador Reportes","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('80000000-0000-4000-8000-000000000005', 'report-owner-admin@example.test', pg_catalog.now(), '{"username":"report_owner_admin","display_name":"Admin Propietario","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('80000000-0000-4000-8000-000000000006', 'report-suspended@example.test', pg_catalog.now(), '{"username":"report_suspended","display_name":"Cuenta Suspendida","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}');

insert into public.user_roles (user_id, role) values
  ('80000000-0000-4000-8000-000000000004', 'admin'),
  ('80000000-0000-4000-8000-000000000005', 'admin');

update private.account_controls
set account_status = 'suspended'
where user_id = '80000000-0000-4000-8000-000000000006';

insert into public.listings (
  id, seller_id, category_id, title, description, physical_condition, circularity_type, price_mxn_minor, status
) values
  ('81000000-0000-4000-8000-000000000001', '80000000-0000-4000-8000-000000000001', (select id from public.categories where slug = 'tecnologia'), 'Artículo reportable uno', 'Descripción válida de un artículo reportable para pruebas.', 'good', 'reused', 12000, 'active'),
  ('81000000-0000-4000-8000-000000000002', '80000000-0000-4000-8000-000000000005', (select id from public.categories where slug = 'hogar'), 'Artículo reportable del admin', 'Descripción válida de un artículo reportable para pruebas.', 'fair', 'restored', 9000, 'active'),
  ('81000000-0000-4000-8000-000000000003', '80000000-0000-4000-8000-000000000001', (select id from public.categories where slug = 'libros'), 'Artículo para descartar reporte', 'Descripción válida de un artículo reportable para pruebas.', 'good', 'reused', 3000, 'active'),
  ('81000000-0000-4000-8000-000000000004', '80000000-0000-4000-8000-000000000002', (select id from public.categories where slug = 'ropa-accesorios'), 'Publicación propia', 'Descripción válida de una publicación de la persona reportante.', 'good', 'reused', 5000, 'active'),
  ('81000000-0000-4000-8000-000000000005', '80000000-0000-4000-8000-000000000001', (select id from public.categories where slug = 'muebles'), 'Artículo aún en revisión', 'Descripción válida de un artículo aún en revisión.', 'good', 'reused', 7000, 'pending_review');

select ok((select relrowsecurity from pg_catalog.pg_class where oid = 'public.listing_reports'::regclass), 'reports table has RLS enabled');
select ok((select relrowsecurity from pg_catalog.pg_class where oid = 'public.listing_report_events'::regclass), 'report event table has RLS enabled');
select ok(has_table_privilege('authenticated', 'public.listing_reports', 'SELECT'), 'authenticated users have report read access subject to RLS');
select ok(not has_table_privilege('authenticated', 'public.listing_reports', 'INSERT'), 'clients cannot insert reports outside the validated RPC');
select ok(not has_table_privilege('authenticated', 'public.listing_reports', 'UPDATE'), 'clients cannot edit report status or evidence');
select ok(not has_table_privilege('authenticated', 'public.listing_reports', 'DELETE'), 'clients cannot delete reports');
select ok(not has_table_privilege('authenticated', 'public.listing_report_events', 'INSERT'), 'clients cannot forge report history');
select ok(not has_table_privilege('authenticated', 'public.listing_report_events', 'DELETE'), 'clients cannot delete report history');
select ok(has_function_privilege('authenticated', 'public.submit_listing_report(uuid,text,text)', 'EXECUTE'), 'authenticated clients may call the validated submit RPC');
select ok(has_function_privilege('authenticated', 'public.review_listing_report(uuid,text)', 'EXECUTE'), 'authenticated clients may call the AAL2 review RPC');
select ok(not has_function_privilege('anon', 'public.submit_listing_report(uuid,text,text)', 'EXECUTE'), 'anonymous clients cannot submit listing reports');

set local role anon;
set local request.jwt.claim.role = 'anon';
select throws_ok($$select public.submit_listing_report('81000000-0000-4000-8000-000000000001', 'counterfeit', '')$$, '42501', null, 'anonymous users cannot execute the authenticated report RPC');

set local role authenticated;
set local request.jwt.claim.sub = '80000000-0000-4000-8000-000000000002';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"80000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}';
select lives_ok($$select public.submit_listing_report('81000000-0000-4000-8000-000000000001', 'counterfeit', 'La marca no coincide con el artículo recibido.')$$, 'active user can report another seller’s visible listing');
select is((select pg_catalog.count(*) from public.listing_reports where reporter_id = '80000000-0000-4000-8000-000000000002'), 1::bigint, 'reporter can read their own report');
select is((select listing_title_snapshot from public.listing_reports where reporter_id = '80000000-0000-4000-8000-000000000002'), 'Artículo reportable uno', 'report stores the submitted listing title snapshot');
select is((select listing_seller_id from public.listing_reports where reporter_id = '80000000-0000-4000-8000-000000000002'), '80000000-0000-4000-8000-000000000001'::uuid, 'report records the listing owner snapshot for conflict checks');
select is((select pg_catalog.count(*) from public.listing_report_events where actor_id = '80000000-0000-4000-8000-000000000002'), 0::bigint, 'reporter cannot read administrative report history');
select throws_ok($$select public.submit_listing_report('81000000-0000-4000-8000-000000000001', 'counterfeit', 'La marca no coincide con el artículo recibido.')$$, '23505', null, 'one open report per reporter and listing is enforced atomically');
select throws_ok($$select public.submit_listing_report('81000000-0000-4000-8000-000000000001', 'other', 'No')$$, '22023', null, 'other reports require enough context');
select throws_ok($$select public.submit_listing_report('81000000-0000-4000-8000-000000000001', 'unknown_reason', '')$$, '22023', null, 'report reason is restricted to the allowlist');
select throws_ok($$select public.submit_listing_report('81000000-0000-4000-8000-000000000001', 'counterfeit', pg_catalog.repeat('x', 1201))$$, '22023', null, 'report details have a strict maximum length');
select throws_ok($$select public.submit_listing_report('81000000-0000-4000-8000-000000000004', 'unsafe_item', '')$$, '42501', null, 'users cannot report their own listing');
select throws_ok($$select public.submit_listing_report('81000000-0000-4000-8000-000000000005', 'unsafe_item', '')$$, '42501', null, 'only active listings can be reported');
select throws_ok($$insert into public.listing_reports (listing_id, listing_seller_id, listing_title_snapshot, reporter_id, reason_code) values ('81000000-0000-4000-8000-000000000001', '80000000-0000-4000-8000-000000000001', 'Artículo reportable uno', '80000000-0000-4000-8000-000000000002', 'counterfeit')$$, '42501', null, 'direct report insert is denied');

set local request.jwt.claim.sub = '80000000-0000-4000-8000-000000000003';
set local request.jwt.claims = '{"sub":"80000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal1"}';
select lives_ok($$select public.submit_listing_report('81000000-0000-4000-8000-000000000002', 'other', 'La publicación parece infringir una regla del catálogo.')$$, 'another user can report the admin-owned listing');
select lives_ok($$select public.submit_listing_report('81000000-0000-4000-8000-000000000003', 'unsafe_item', '')$$, 'reporters can report separate active listings');
select is((select pg_catalog.count(*) from public.listing_reports where reporter_id = '80000000-0000-4000-8000-000000000003'), 2::bigint, 'second reporter sees only their two reports');
select is((select pg_catalog.count(*) from public.listing_reports where reporter_id = '80000000-0000-4000-8000-000000000002'), 0::bigint, 'second reporter cannot read another user’s reports');

set local role authenticated;
set local request.jwt.claim.sub = '80000000-0000-4000-8000-000000000006';
set local request.jwt.claims = '{"sub":"80000000-0000-4000-8000-000000000006","role":"authenticated","aal":"aal1"}';
select throws_ok($$select public.submit_listing_report('81000000-0000-4000-8000-000000000003', 'unsafe_item', '')$$, '42501', null, 'suspended accounts cannot submit reports');

set local request.jwt.claim.sub = '80000000-0000-4000-8000-000000000004';
set local request.jwt.claims = '{"sub":"80000000-0000-4000-8000-000000000004","role":"authenticated","aal":"aal1"}';
select is((select pg_catalog.count(*) from public.listing_reports), 0::bigint, 'AAL1 administrator cannot read private report details');
select is((select pg_catalog.count(*) from public.listing_report_events), 0::bigint, 'AAL1 administrator cannot read report history');
select throws_ok($$select public.review_listing_report((select id from public.listing_reports where listing_id = '81000000-0000-4000-8000-000000000001'), 'listing_removed')$$, '42501', null, 'AAL1 administrator cannot resolve reports');

set local request.jwt.claims = '{"sub":"80000000-0000-4000-8000-000000000004","role":"authenticated","aal":"aal2"}';
select is((select pg_catalog.count(*) from public.listing_reports), 3::bigint, 'AAL2 administrator can read reports for other sellers');
select is((select pg_catalog.count(*) from public.listings where id in ('81000000-0000-4000-8000-000000000001', '81000000-0000-4000-8000-000000000002', '81000000-0000-4000-8000-000000000003')), 3::bigint, 'AAL2 moderator can read only listings with open reports');
select is((select pg_catalog.count(*) from public.listing_report_events), 3::bigint, 'AAL2 moderator can read the append-only event history');
select throws_ok($$select public.review_listing_report((select id from public.listing_reports where listing_id = '81000000-0000-4000-8000-000000000001'), 'not_a_decision')$$, '22023', null, 'review decision is restricted to the allowlist');
select throws_ok($$select public.review_listing_report((select id from public.listing_reports where listing_id = '81000000-0000-4000-8000-000000000002'), 'already_unavailable')$$, '22023', null, 'already_unavailable is not valid while the listing remains active');

select is(public.review_listing_report((select id from public.listing_reports where listing_id = '81000000-0000-4000-8000-000000000001'), 'listing_removed'), 'action_taken', 'AAL2 moderator can remove a reported active listing');
select is((select pg_catalog.count(*) from public.listings where id = '81000000-0000-4000-8000-000000000001'), 0::bigint, 'moderators lose listing access after the open report is resolved');
set local role service_role;
select is((select status from public.listings where id = '81000000-0000-4000-8000-000000000001'), 'rejected', 'report action changes a confirmed violation to rejected');
set local role authenticated;
set local request.jwt.claim.sub = '80000000-0000-4000-8000-000000000004';
set local request.jwt.claims = '{"sub":"80000000-0000-4000-8000-000000000004","role":"authenticated","aal":"aal2"}';
select is((select reason_code from public.listing_status_history where listing_id = '81000000-0000-4000-8000-000000000001' order by changed_at desc, id desc limit 1), 'report_confirmed', 'report action records its reason in listing history');
select is((select status from public.listing_reports where listing_id = '81000000-0000-4000-8000-000000000001'), 'action_taken', 'report decision is stored on the report');
select is((select pg_catalog.count(*) from public.listing_report_events where report_id = (select id from public.listing_reports where listing_id = '81000000-0000-4000-8000-000000000001') and event_type = 'listing_removed'), 1::bigint, 'removal decision appends an audit event');
select throws_ok($$select public.review_listing_report((select id from public.listing_reports where listing_id = '81000000-0000-4000-8000-000000000001'), 'no_violation')$$, '42501', null, 'resolved reports cannot be decided twice');

set local request.jwt.claim.sub = '80000000-0000-4000-8000-000000000005';
set local request.jwt.claims = '{"sub":"80000000-0000-4000-8000-000000000005","role":"authenticated","aal":"aal2"}';
select is((select pg_catalog.count(*) from public.listing_reports where listing_id = '81000000-0000-4000-8000-000000000002'), 0::bigint, 'administrator cannot inspect reports about their own listing');
select is((select pg_catalog.count(*) from public.listing_report_events where report_id = (select id from public.listing_reports where listing_id = '81000000-0000-4000-8000-000000000002')), 0::bigint, 'administrator cannot inspect history for their own listing report');
select throws_ok($$select public.review_listing_report((select id from public.listing_reports where listing_id = '81000000-0000-4000-8000-000000000002'), 'no_violation')$$, '42501', null, 'administrator cannot review a report about their own listing');
select is(public.transition_listing('81000000-0000-4000-8000-000000000002', 'pause'), 'paused', 'listing owner can pause a listing while its report is open');

set local request.jwt.claim.sub = '80000000-0000-4000-8000-000000000004';
set local request.jwt.claims = '{"sub":"80000000-0000-4000-8000-000000000004","role":"authenticated","aal":"aal2"}';
select is(public.review_listing_report((select id from public.listing_reports where listing_id = '81000000-0000-4000-8000-000000000002'), 'already_unavailable'), 'dismissed', 'moderator can close a report after the listing became unavailable');
select is((select status from public.listing_reports where listing_id = '81000000-0000-4000-8000-000000000002'), 'dismissed', 'unavailable listing report is dismissed with an explicit reason');

select is(public.review_listing_report((select id from public.listing_reports where listing_id = '81000000-0000-4000-8000-000000000003'), 'no_violation'), 'dismissed', 'moderator can dismiss an unsubstantiated report');
select is((select status from public.listings where id = '81000000-0000-4000-8000-000000000003'), 'active', 'dismissing a report does not change listing availability');
select is((select resolution_code from public.listing_reports where listing_id = '81000000-0000-4000-8000-000000000003'), 'no_violation', 'dismissal reason is retained for the reporter and audit');
select is((select pg_catalog.count(*) from public.listing_report_events where report_id = (select id from public.listing_reports where listing_id = '81000000-0000-4000-8000-000000000003')), 2::bigint, 'submission and resolution remain in append-only history');

select * from finish();
rollback;
