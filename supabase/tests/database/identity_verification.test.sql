begin;

create extension if not exists pgtap with schema extensions;
select plan(39);

select ok(
  (select not public from storage.buckets where id = 'identity-documents')
  and (select file_size_limit = 4194304 from storage.buckets where id = 'identity-documents')
  and (select allowed_mime_types = array['image/jpeg']::text[] from storage.buckets where id = 'identity-documents'),
  'identity bucket stays private with a server-normalized JPEG-only upload limit'
);
select ok(not exists (
  select 1 from pg_catalog.pg_policies
  where schemaname = 'storage' and tablename = 'objects'
    and policyname in ('Users read own identity documents', 'Users upload own identity documents')
), 'clients have no direct read or upload policy for identity objects');
select ok(
  (select prosecdef from pg_catalog.pg_proc
   where oid = 'public.review_identity_verification(uuid,text,text)'::regprocedure)
  and (select proconfig @> array['search_path=""'] from pg_catalog.pg_proc
       where oid = 'public.review_identity_verification(uuid,text,text)'::regprocedure),
  'review RPC runs as a narrowly granted definer with an empty search_path'
);
select ok(
  pg_catalog.has_function_privilege('authenticated', 'public.submit_identity_verification(text,integer)', 'EXECUTE')
  and pg_catalog.has_function_privilege('authenticated', 'public.review_identity_verification(uuid,text,text)', 'EXECUTE')
  and not pg_catalog.has_function_privilege('anon', 'public.review_identity_verification(uuid,text,text)', 'EXECUTE'),
  'user-facing functions are granted only to authenticated users'
);
select ok(
  pg_catalog.has_function_privilege('service_role', 'public.begin_verification_document_access(uuid,uuid)', 'EXECUTE')
  and not pg_catalog.has_function_privilege('authenticated', 'public.begin_verification_document_access(uuid,uuid)', 'EXECUTE')
  and not pg_catalog.has_function_privilege('anon', 'public.list_expired_verification_documents()', 'EXECUTE'),
  'document access and retention functions are server-only'
);
select ok(
  not pg_catalog.has_table_privilege('authenticated', 'public.verification_document_access_events', 'SELECT')
  and not pg_catalog.has_table_privilege('authenticated', 'public.verification_reviews', 'INSERT'),
  'clients cannot inspect audit events or insert review decisions directly'
);

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
  ('60000000-0000-4000-8000-000000000001', 'verify-one@example.test', pg_catalog.now(), '{"username":"verify_one","display_name":"Prueba Uno","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('60000000-0000-4000-8000-000000000002', 'verify-admin@example.test', pg_catalog.now(), '{"username":"verify_admin","display_name":"Revisión Demo","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('60000000-0000-4000-8000-000000000003', 'verify-three@example.test', pg_catalog.now(), '{"username":"verify_three","display_name":"Prueba Tres","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}');

insert into public.user_roles (user_id, role)
values ('60000000-0000-4000-8000-000000000002', 'admin');

insert into storage.objects (bucket_id, name, owner_id, metadata) values
  ('identity-documents', '60000000-0000-4000-8000-000000000001/11111111-1111-4111-8111-111111111111.jpg', '60000000-0000-4000-8000-000000000001', '{"mimetype":"image/jpeg","size":1024}'),
  ('identity-documents', '60000000-0000-4000-8000-000000000002/22222222-2222-4222-8222-222222222222.jpg', '60000000-0000-4000-8000-000000000002', '{"mimetype":"image/jpeg","size":1024}');

set local role authenticated;
set local request.jwt.claim.sub = '60000000-0000-4000-8000-000000000001';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"60000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';

select lives_ok(
  $$select public.submit_identity_verification('60000000-0000-4000-8000-000000000001/11111111-1111-4111-8111-111111111111.jpg', 1024)$$,
  'a confirmed user can submit a server-stored fictitious JPEG'
);
select is(
  (select pg_catalog.count(*) from public.verification_requests where user_id = '60000000-0000-4000-8000-000000000001' and status = 'pending_review'),
  1::bigint,
  'submission creates exactly one pending request'
);
select is(
  (select pg_catalog.count(*) from public.verification_documents where user_id = '60000000-0000-4000-8000-000000000001' and content_type = 'image/jpeg'),
  1::bigint,
  'submission stores minimal JPEG metadata only'
);
select throws_ok(
  $$insert into public.verification_requests (user_id) values ('60000000-0000-4000-8000-000000000001')$$,
  '42501', null,
  'users cannot insert request status directly'
);
select throws_ok(
  $$update public.verification_requests set status = 'approved' where user_id = '60000000-0000-4000-8000-000000000001'$$,
  '42501', null,
  'users cannot change a verification result directly'
);
select is(
  (select pg_catalog.count(*) from storage.objects where bucket_id = 'identity-documents'),
  0::bigint,
  'users cannot read private identity object metadata through Storage'
);
select throws_ok(
  $$select public.submit_identity_verification('60000000-0000-4000-8000-000000000001/11111111-1111-4111-8111-111111111111.jpg', 1024)$$,
  '55000', 'verification already pending',
  'a user cannot create a second open verification request'
);
select throws_ok(
  $$select public.review_identity_verification((select id from public.verification_requests where user_id = '60000000-0000-4000-8000-000000000001'), 'approved', 'demo_fixture_reviewed')$$,
  '42501', 'verification administrator with aal2 required',
  'a non-administrator cannot review an identity request'
);

reset role;
set local role service_role;
select is(
  (public.begin_verification_document_access(
    (select id from public.verification_requests where user_id = '60000000-0000-4000-8000-000000000001'),
    '60000000-0000-4000-8000-000000000002'
  ) ->> 'allowed'),
  'true',
  'server access can start an audited read for an administrator while the request is pending'
);
select lives_ok(
  $$select public.finish_verification_document_access(
    (select id from public.verification_document_access_events
     where event_type = 'attempt'
       and request_id = (select id from public.verification_requests where user_id = '60000000-0000-4000-8000-000000000001')
     order by created_at desc, id desc limit 1),
    'served', 1024
  )$$,
  'a successful server read appends a separate access result'
);
select is(
  (select pg_catalog.count(*) from public.verification_document_access_events
   where actor_id = '60000000-0000-4000-8000-000000000002'
     and request_id = (select id from public.verification_requests where user_id = '60000000-0000-4000-8000-000000000001')),
  2::bigint,
  'both the access attempt and its result are auditable'
);

reset role;
set local role authenticated;
set local request.jwt.claim.sub = '60000000-0000-4000-8000-000000000002';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"60000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}';
select is(
  (select pg_catalog.count(*) from public.verification_requests
   where status = 'pending_review' and user_id = '60000000-0000-4000-8000-000000000001'),
  0::bigint,
  'an administrator without AAL2 cannot read the review queue'
);
select throws_ok(
  $$select public.review_identity_verification((select id from public.verification_requests where user_id = '60000000-0000-4000-8000-000000000001'), 'approved', 'demo_fixture_reviewed')$$,
  '42501', 'verification administrator with aal2 required',
  'an administrator at AAL1 cannot make a review decision'
);

set local request.jwt.claims = '{"sub":"60000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal2"}';
select is(
  (select pg_catalog.count(*) from public.verification_requests
   where status = 'pending_review' and user_id = '60000000-0000-4000-8000-000000000001'),
  1::bigint,
  'an administrator at AAL2 can read the review queue'
);
select lives_ok(
  $$select public.submit_identity_verification('60000000-0000-4000-8000-000000000002/22222222-2222-4222-8222-222222222222.jpg', 1024)$$,
  'an administrator can also submit their own fictitious verification'
);
select throws_ok(
  $$select public.review_identity_verification((select id from public.verification_requests where user_id = '60000000-0000-4000-8000-000000000002'), 'approved', 'demo_fixture_reviewed')$$,
  '42501', 'self review is not allowed',
  'an administrator cannot review their own identity request'
);
select lives_ok(
  $$select public.review_identity_verification((select id from public.verification_requests where user_id = '60000000-0000-4000-8000-000000000001'), 'approved', 'demo_fixture_reviewed')$$,
  'an AAL2 administrator can approve a fictitious review'
);
select is(
  (select status from public.verification_requests where user_id = '60000000-0000-4000-8000-000000000001'),
  'approved',
  'the review RPC moves the request to the approved state'
);
select is(
  (select pg_catalog.count(*) from public.verification_reviews where applicant_id = '60000000-0000-4000-8000-000000000001' and reviewer_id = '60000000-0000-4000-8000-000000000002'),
  1::bigint,
  'the review is stored with distinct applicant and reviewer identities'
);
select throws_ok(
  $$update public.verification_reviews set reason_code = 'other'$$,
  '42501', null,
  'review history is append-only for authenticated users'
);
select is(
  (select status from public.verification_requests where user_id = '60000000-0000-4000-8000-000000000001'),
  'approved',
  'the applicant can see their own verification state'
);

reset role;
set local role service_role;
select is(
  (public.begin_verification_document_access(
    (select id from public.verification_requests where user_id = '60000000-0000-4000-8000-000000000001'),
    '60000000-0000-4000-8000-000000000002'
  ) ->> 'reason_code'),
  'request_not_pending',
  'the server refuses to serve a document after its request is closed'
);
update public.verification_documents
set retention_at = pg_catalog.now() - interval '1 minute'
where user_id = '60000000-0000-4000-8000-000000000001';
select is(
  (select pg_catalog.count(*) from public.list_expired_verification_documents()),
  1::bigint,
  'the server retention worker receives expired object keys'
);
select is(
  public.finish_verification_document_purge((select id from public.verification_documents limit 1)),
  false,
  'purge metadata is refused while the private Storage object still exists'
);
select is(
  (select status from public.verification_requests where user_id = '60000000-0000-4000-8000-000000000001'),
  'approved',
  'a refused purge does not rewrite the review result'
);
insert into public.verification_requests (id, user_id, status)
values ('63333333-3333-4333-8333-333333333333', '60000000-0000-4000-8000-000000000003', 'pending_review');
insert into public.verification_documents (
  id, request_id, user_id, object_path, content_type, byte_size, retention_at
) values (
  '64444444-4444-4444-8444-444444444444',
  '63333333-3333-4333-8333-333333333333',
  '60000000-0000-4000-8000-000000000003',
  '60000000-0000-4000-8000-000000000003/33333333-3333-4333-8333-333333333333.jpg',
  'image/jpeg', 1024, pg_catalog.now() - interval '1 minute'
);
select ok(not exists (
  select 1 from storage.objects
  where bucket_id = 'identity-documents'
    and name = '60000000-0000-4000-8000-000000000003/33333333-3333-4333-8333-333333333333.jpg'
), 'the purge completion fixture represents bytes already removed by Storage API');
select is(
  public.finish_verification_document_purge('64444444-4444-4444-8444-444444444444'),
  true,
  'the server finalizes metadata after the Storage object is absent'
);
select is(
  (select status from public.verification_requests where id = '63333333-3333-4333-8333-333333333333'),
  'expired',
  'purging a pending request closes it as expired'
);
select is(
  (select pg_catalog.count(*) from public.verification_documents where id = '64444444-4444-4444-8444-444444444444'),
  0::bigint,
  'purge completion removes the sensitive document metadata'
);
select is(
  (select pg_catalog.count(*) from public.verification_document_access_events
   where request_id = '63333333-3333-4333-8333-333333333333' and event_type = 'purged'),
  1::bigint,
  'purge completion records a minimized audit event'
);
update public.verification_requests
set closed_at = pg_catalog.now() - interval '91 days'
where user_id = '60000000-0000-4000-8000-000000000001';
update public.verification_document_access_events
set created_at = pg_catalog.now() - interval '91 days';
select lives_ok(
  $$select public.purge_old_verification_metadata()$$,
  'the server retention worker can purge old minimized metadata'
);
select is(
  (select pg_catalog.count(*) from public.verification_requests where user_id = '60000000-0000-4000-8000-000000000001'),
  1::bigint,
  'old closed request metadata remains while its private document metadata remains'
);
select is(
  (select pg_catalog.count(*) from public.verification_document_access_events),
  0::bigint,
  'access audit metadata is purged after the documented retention period'
);

select * from finish();
rollback;
