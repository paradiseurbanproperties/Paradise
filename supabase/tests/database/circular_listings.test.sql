begin;

create extension if not exists pgtap with schema extensions;
select plan(77);

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
  ('70000000-0000-4000-8000-000000000001', 'listing-seller@example.test', pg_catalog.now(), '{"username":"listing_seller","display_name":"Vendedora Uno","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('70000000-0000-4000-8000-000000000002', 'listing-pending@example.test', pg_catalog.now(), '{"username":"listing_pending","display_name":"Vendedor Dos","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('70000000-0000-4000-8000-000000000003', 'listing-admin@example.test', pg_catalog.now(), '{"username":"listing_admin","display_name":"Admin Uno","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}');

insert into public.user_roles (user_id, role)
values ('70000000-0000-4000-8000-000000000003', 'admin');

insert into public.verification_requests (user_id, status, reviewed_at, closed_at)
values ('70000000-0000-4000-8000-000000000001', 'approved', pg_catalog.now(), pg_catalog.now());

insert into public.listings (
  id, seller_id, category_id, title, description, physical_condition,
  circularity_type, price_mxn_minor, status, municipality, state
) values
  ('71000000-0000-4000-8000-000000000001', '70000000-0000-4000-8000-000000000001', (select id from public.categories where slug = 'tecnologia'), 'Equipo visible', 'Descripción de prueba suficiente para el artículo publicado.', 'good', 'reused', 10000, 'active', 'Coyoacán', 'Ciudad de México'),
  ('71000000-0000-4000-8000-000000000002', '70000000-0000-4000-8000-000000000001', (select id from public.categories where slug = 'muebles'), 'En revisión', 'Descripción de prueba suficiente para el artículo en revisión.', 'fair', 'restored', 25000, 'pending_review', 'Coyoacán', 'Ciudad de México'),
  ('71000000-0000-4000-8000-000000000003', '70000000-0000-4000-8000-000000000003', (select id from public.categories where slug = 'hogar'), 'Pendiente del admin', 'Descripción de prueba suficiente para un artículo administrativo.', 'good', 'reused', 5000, 'pending_review', null, null),
  ('71000000-0000-4000-8000-000000000004', '70000000-0000-4000-8000-000000000002', (select id from public.categories where slug = 'libros'), 'Borrador privado', 'Descripción de prueba suficiente para un artículo aún no publicado.', 'good', 'reused', 3500, 'draft', null, null),
  ('71000000-0000-4000-8000-000000000005', '70000000-0000-4000-8000-000000000001', (select id from public.categories where slug = 'ropa-accesorios'), 'Borrador verificable', 'Descripción de prueba suficiente para un artículo que se revisará.', 'like_new', 'reused', 8000, 'draft', null, null);

insert into storage.objects (bucket_id, name, owner_id, metadata) values
  ('listing-images', '70000000-0000-4000-8000-000000000001/71000000-0000-4000-8000-000000000001/72000000-0000-4000-8000-000000000001.webp', '70000000-0000-4000-8000-000000000001', '{"mimetype":"image/webp","size":1024}'),
  ('listing-images', '70000000-0000-4000-8000-000000000002/71000000-0000-4000-8000-000000000004/72000000-0000-4000-8000-000000000002.webp', '70000000-0000-4000-8000-000000000002', '{"mimetype":"image/webp","size":1024}'),
  ('listing-images', '70000000-0000-4000-8000-000000000002/71000000-0000-4000-8000-000000000004/72000000-0000-4000-8000-000000000003.webp', '70000000-0000-4000-8000-000000000002', '{"mimetype":"image/webp","size":1024}'),
  ('listing-images', '70000000-0000-4000-8000-000000000002/71000000-0000-4000-8000-000000000004/72000000-0000-4000-8000-000000000004.webp', '70000000-0000-4000-8000-000000000002', '{"mimetype":"image/webp","size":1024}'),
  ('listing-images', '70000000-0000-4000-8000-000000000001/71000000-0000-4000-8000-000000000002/72000000-0000-4000-8000-000000000005.webp', '70000000-0000-4000-8000-000000000001', '{"mimetype":"image/webp","size":1024}');

insert into public.listing_images (id, listing_id, storage_path, position, byte_size, width, height) values
  ('73000000-0000-4000-8000-000000000001', '71000000-0000-4000-8000-000000000001', '70000000-0000-4000-8000-000000000001/71000000-0000-4000-8000-000000000001/72000000-0000-4000-8000-000000000001.webp', 0, 1024, 1200, 900),
  ('73000000-0000-4000-8000-000000000002', '71000000-0000-4000-8000-000000000004', '70000000-0000-4000-8000-000000000002/71000000-0000-4000-8000-000000000004/72000000-0000-4000-8000-000000000002.webp', 0, 1024, 900, 1200),
  ('73000000-0000-4000-8000-000000000003', '71000000-0000-4000-8000-000000000004', '70000000-0000-4000-8000-000000000002/71000000-0000-4000-8000-000000000004/72000000-0000-4000-8000-000000000003.webp', 1, 1024, 900, 1200),
  ('73000000-0000-4000-8000-000000000005', '71000000-0000-4000-8000-000000000002', '70000000-0000-4000-8000-000000000001/71000000-0000-4000-8000-000000000002/72000000-0000-4000-8000-000000000005.webp', 0, 1024, 1200, 800);

select is((select pg_catalog.count(*) from pg_catalog.pg_class where relname in ('listings', 'listing_images', 'listing_price_history', 'listing_status_history') and relrowsecurity), 4::bigint, 'RLS is enabled on all public listing tables');
select ok((select relrowsecurity from pg_catalog.pg_class where oid = 'private.account_controls'::regclass), 'private account controls also use RLS');
select ok(not has_table_privilege('authenticated', 'private.account_controls', 'SELECT'), 'clients cannot read private account controls');
select is((select file_size_limit from storage.buckets where id = 'listing-images'), 4194304::bigint, 'listing image bucket has a four MiB output limit');
select is((select allowed_mime_types from storage.buckets where id = 'listing-images'), array['image/webp']::text[], 'listing image bucket accepts only re-encoded WebP');
select is((select public from storage.buckets where id = 'listing-images'), false, 'listing image bucket remains private');
select ok(not exists (select 1 from pg_catalog.pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'Users manage own listing image staging files'), 'direct owner-scoped staging write policy was removed');
select is((select pg_catalog.count(*) from public.listing_price_history where listing_id between '71000000-0000-4000-8000-000000000001'::uuid and '71000000-0000-4000-8000-000000000005'::uuid), 5::bigint, 'each fixture listing creation captures an initial price');
select is((select pg_catalog.count(*) from public.listing_status_history where listing_id between '71000000-0000-4000-8000-000000000001'::uuid and '71000000-0000-4000-8000-000000000005'::uuid), 5::bigint, 'each fixture listing creation captures its initial status');
select is((select pg_catalog.count(*) from private.account_controls where user_id in (
  '70000000-0000-4000-8000-000000000001',
  '70000000-0000-4000-8000-000000000002',
  '70000000-0000-4000-8000-000000000003'
)), 3::bigint, 'new Auth users receive a private active-account control row');

set local role anon;
set local request.jwt.claim.role = 'anon';
select is((select pg_catalog.count(*) from public.listings), 1::bigint, 'anonymous visitors see only visible listings');
select is((select pg_catalog.count(*) from public.listing_images), 1::bigint, 'anonymous visitors see image metadata only for visible listings');
select is((select pg_catalog.count(*) from storage.objects where bucket_id = 'listing-images'), 1::bigint, 'anonymous visitors can fetch only images attached to visible listings');

set local role authenticated;
set local request.jwt.claim.sub = '70000000-0000-4000-8000-000000000002';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"70000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}';
select is(public.can_current_user_publish_listings(), false, 'unverified user is not eligible to submit a listing');
select is((select pg_catalog.count(*) from public.listings), 2::bigint, 'seller sees public listings and their own drafts');
select is((select pg_catalog.count(*) from public.listing_images), 3::bigint, 'seller sees both images on their draft and the public listing image');
select is((select pg_catalog.count(*) from storage.objects where bucket_id = 'listing-images'), 4::bigint, 'seller can fetch own draft paths and the public listing image');
select lives_ok($$insert into public.listings (category_id, title, description, physical_condition, circularity_type, price_mxn_minor) values ((select id from public.categories where slug = 'libros'), 'Borrador nuevo', 'Descripción suficientemente larga para crear un borrador válido.', 'good', 'reused', 1200)$$, 'seller can create a draft without setting its owner');
select is((select seller_id from public.listings where title = 'Borrador nuevo'), '70000000-0000-4000-8000-000000000002'::uuid, 'draft owner is taken from the authenticated session');
select lives_ok($$update public.listings set price_mxn_minor = 4000 where id = '71000000-0000-4000-8000-000000000004'$$, 'seller can edit the price of their draft');
select is((select pg_catalog.count(*) from public.listing_price_history where listing_id = '71000000-0000-4000-8000-000000000004'), 2::bigint, 'draft price changes append to price history');
select is((select changed_by from public.listing_price_history where listing_id = '71000000-0000-4000-8000-000000000004' order by changed_at desc, id desc limit 1), '70000000-0000-4000-8000-000000000002'::uuid, 'price history records the authenticated actor');
select lives_ok($$update public.listings set title = 'Intento ajeno' where id = '71000000-0000-4000-8000-000000000001'$$, 'cross-owner update is filtered by RLS');
select is((select title from public.listings where id = '71000000-0000-4000-8000-000000000001'), 'Equipo visible', 'cross-owner update leaves the listing unchanged');
select throws_ok($$update public.listings set status = 'active' where id = '71000000-0000-4000-8000-000000000004'$$, '42501', null, 'seller cannot directly update commercial status');
select throws_ok($$insert into public.listings (seller_id, category_id, title, description, physical_condition, circularity_type, price_mxn_minor, status) values ('70000000-0000-4000-8000-000000000001', (select id from public.categories where slug = 'libros'), 'Alta ajena', 'Descripción suficientemente larga para evitar el rechazo de longitud.', 'good', 'reused', 1200, 'active')$$, '42501', null, 'seller cannot choose owner or initial status');
select throws_ok($$select * from private.account_controls$$, '42501', null, 'clients cannot query private account status');
select throws_ok($$insert into public.listing_images (listing_id, storage_path, position, byte_size, width, height) values ('71000000-0000-4000-8000-000000000004', '70000000-0000-4000-8000-000000000002/71000000-0000-4000-8000-000000000004/72000000-0000-4000-8000-000000000003.webp', 1, 500, 800, 800)$$, '42501', null, 'image metadata writes are restricted to the server');
select throws_ok($$insert into storage.objects (bucket_id, name, owner_id, metadata) values ('listing-images', '70000000-0000-4000-8000-000000000002/71000000-0000-4000-8000-000000000004/72000000-0000-4000-8000-000000000003.webp', '70000000-0000-4000-8000-000000000002', '{"mimetype":"image/webp","size":500}')$$, '42501', null, 'seller cannot upload unvalidated object bytes directly');
select throws_ok($$delete from storage.objects where bucket_id = 'listing-images' and name = '70000000-0000-4000-8000-000000000002/71000000-0000-4000-8000-000000000004/72000000-0000-4000-8000-000000000002.webp'$$, '42501', 'Direct deletion from storage tables is not allowed. Use the Storage API instead.', 'Storage protects its object records from direct SQL deletion');
select is((select pg_catalog.count(*) from storage.objects where bucket_id = 'listing-images' and name = '70000000-0000-4000-8000-000000000002/71000000-0000-4000-8000-000000000004/72000000-0000-4000-8000-000000000002.webp'), 1::bigint, 'seller cannot delete an image through direct Storage access');
select ok(not has_function_privilege('authenticated', 'public.register_listing_image(uuid,uuid,uuid,text,text,integer,integer,integer)', 'EXECUTE'), 'authenticated users cannot call the privileged image registration RPC');
select ok(not has_function_privilege('authenticated', 'public.reorder_listing_images(uuid,uuid,uuid[])', 'EXECUTE'), 'authenticated users cannot call the privileged image reorder RPC');
select ok(not has_function_privilege('authenticated', 'public.delete_listing_image_metadata(uuid,uuid,uuid)', 'EXECUTE'), 'authenticated users cannot call the privileged image deletion RPC');
select throws_ok($$select public.register_listing_image('70000000-0000-4000-8000-000000000002', '71000000-0000-4000-8000-000000000004', '72000000-0000-4000-8000-000000000004', '70000000-0000-4000-8000-000000000002/71000000-0000-4000-8000-000000000004/72000000-0000-4000-8000-000000000004.webp', 'Cuarta imagen', 1024, 640, 480)$$, '42501', null, 'authenticated seller cannot use the service-only image registration RPC');
select is(public.transition_listing((select id from public.listings where title = 'Borrador nuevo'), 'archive'), 'archived', 'seller can archive their own draft');
select is((select reason_code from public.listing_status_history where listing_id = (select id from public.listings where title = 'Borrador nuevo') order by changed_at desc, id desc limit 1), 'seller_archived', 'archive transition records its reason');
select throws_ok($$select public.transition_listing('71000000-0000-4000-8000-000000000004', 'submit_for_review')$$, '42501', null, 'unverified seller cannot submit a draft for review');

set local request.jwt.claim.sub = '70000000-0000-4000-8000-000000000003';
set local request.jwt.claims = '{"sub":"70000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal1"}';
select is((select pg_catalog.count(*) from storage.objects where bucket_id = 'listing-images'), 1::bigint, 'AAL1 admin cannot read images from pending listings');
select throws_ok($$select public.transition_listing('71000000-0000-4000-8000-000000000002', 'approve')$$, '42501', null, 'admin at AAL1 cannot moderate a listing');

set local request.jwt.claims = '{"sub":"70000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal2"}';
select is((select pg_catalog.count(*) from storage.objects where bucket_id = 'listing-images'), 2::bigint, 'AAL2 admin can read the pending listing image for moderation');
select is(public.transition_listing('71000000-0000-4000-8000-000000000002', 'approve'), 'active', 'admin at AAL2 can approve an eligible seller listing');
select is((select status from public.listings where id = '71000000-0000-4000-8000-000000000002'), 'active', 'approved listing state persists after the transition');
select is((select reason_code from public.listing_status_history where listing_id = '71000000-0000-4000-8000-000000000002' order by changed_at desc, id desc limit 1), 'moderation_approved', 'moderation approval is captured in status history');
select throws_ok($$select public.transition_listing('71000000-0000-4000-8000-000000000003', 'approve')$$, '42501', null, 'admin cannot approve their own listing');

set local request.jwt.claim.sub = '70000000-0000-4000-8000-000000000001';
set local request.jwt.claims = '{"sub":"70000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
select is(public.can_current_user_publish_listings(), true, 'confirmed verified active seller is eligible');
select throws_ok($$select public.transition_listing('71000000-0000-4000-8000-000000000005', 'submit_for_review')$$, '42501', null, 'eligible seller cannot bypass the current listing policy acceptance');
select ok(not has_function_privilege('authenticated', 'public.accept_current_listing_policy(uuid)', 'EXECUTE'), 'authenticated users cannot call the server-only policy acceptance RPC');
select throws_ok($$insert into public.listing_policy_acceptances (user_id, policy_version) values ('70000000-0000-4000-8000-000000000001', 'listing-policy-2026-11-28-v1')$$, '42501', null, 'seller cannot directly record acceptance of the current policy');
select throws_ok($$insert into public.listing_policy_acceptances (user_id, policy_version) values ('70000000-0000-4000-8000-000000000001', 'listing-policy-old')$$, '42501', null, 'seller cannot accept a stale policy version');
select throws_ok($$insert into public.listing_policy_acceptances (user_id, policy_version) values ('70000000-0000-4000-8000-000000000002', 'listing-policy-2026-11-28-v1')$$, '42501', null, 'seller cannot record policy acceptance for another account');
select throws_ok($$update public.listing_policy_acceptances set accepted_at = pg_catalog.now() where user_id = '70000000-0000-4000-8000-000000000001'$$, '42501', null, 'policy acceptance records cannot be updated');
select throws_ok($$delete from public.listing_policy_acceptances where user_id = '70000000-0000-4000-8000-000000000001'$$, '42501', null, 'policy acceptance records cannot be deleted through the API');
select throws_ok($$insert into public.listing_policy_acceptances (user_id, policy_version, accepted_at) values ('70000000-0000-4000-8000-000000000001', 'listing-policy-2026-11-28-v1', '2000-01-01 UTC')$$, '42501', null, 'client cannot set the recorded acceptance timestamp');
set local role service_role;
select lives_ok($$select public.accept_current_listing_policy('70000000-0000-4000-8000-000000000001')$$, 'server records acceptance for a confirmed active account');
set local role authenticated;
select is((select pg_catalog.count(*) from public.listing_policy_acceptances where user_id = '70000000-0000-4000-8000-000000000001' and policy_version = 'listing-policy-2026-11-28-v1'), 1::bigint, 'policy acceptance is recorded for its version');
select ok((select accepted_at > '2000-01-01 UTC' from public.listing_policy_acceptances where user_id = '70000000-0000-4000-8000-000000000001' and policy_version = 'listing-policy-2026-11-28-v1'), 'acceptance timestamp is assigned by the database');
select is(public.transition_listing('71000000-0000-4000-8000-000000000005', 'submit_for_review'), 'pending_review', 'eligible seller can submit a draft for moderation');
select is((select reason_code from public.listing_status_history where listing_id = '71000000-0000-4000-8000-000000000005' order by changed_at desc, id desc limit 1), 'submitted_for_review', 'submission is captured in status history');
set local request.jwt.claim.sub = '70000000-0000-4000-8000-000000000003';
set local request.jwt.claims = '{"sub":"70000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal2"}';
select is(public.transition_listing('71000000-0000-4000-8000-000000000005', 'reject', 'image_policy'), 'rejected', 'admin can reject another seller listing with a policy reason');
select is((select reason_code from public.listing_status_history where listing_id = '71000000-0000-4000-8000-000000000005' order by changed_at desc, id desc limit 1), 'image_policy', 'moderation rejection reason is captured in status history');
set local request.jwt.claim.sub = '70000000-0000-4000-8000-000000000001';
set local request.jwt.claims = '{"sub":"70000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
select is(public.transition_listing('71000000-0000-4000-8000-000000000001', 'pause'), 'paused', 'seller can pause their active listing');
select is((select reason_code from public.listing_status_history where listing_id = '71000000-0000-4000-8000-000000000001' order by changed_at desc, id desc limit 1), 'seller_paused', 'pause is captured in status history');
select is((select pg_catalog.count(*) from storage.objects where bucket_id = 'listing-images' and name = '70000000-0000-4000-8000-000000000001/71000000-0000-4000-8000-000000000001/72000000-0000-4000-8000-000000000001.webp'), 1::bigint, 'owner can still fetch an image when their listing is paused');
select throws_ok($$select public.transition_listing('71000000-0000-4000-8000-000000000004', 'pause')$$, '42501', null, 'seller cannot transition a listing they do not own');

set local role service_role;
select is(public.register_listing_image(
  '70000000-0000-4000-8000-000000000002',
  '71000000-0000-4000-8000-000000000004',
  '72000000-0000-4000-8000-000000000004',
  '70000000-0000-4000-8000-000000000002/71000000-0000-4000-8000-000000000004/72000000-0000-4000-8000-000000000004.webp',
  'Tercera imagen', 1024, 640, 480
), 2::smallint, 'server can atomically register a photo in the next free position');
select lives_ok($$select public.reorder_listing_images(
  '70000000-0000-4000-8000-000000000002',
  '71000000-0000-4000-8000-000000000004',
  array['72000000-0000-4000-8000-000000000004', '73000000-0000-4000-8000-000000000003', '73000000-0000-4000-8000-000000000002']::uuid[]
)$$, 'server can reorder all owned draft images in one transaction');
select is((select position from public.listing_images where id = '72000000-0000-4000-8000-000000000004'), 0::smallint, 'reordered image receives the requested first position');
select is(public.delete_listing_image_metadata(
  '70000000-0000-4000-8000-000000000002',
  '71000000-0000-4000-8000-000000000004',
  '73000000-0000-4000-8000-000000000002'
), '70000000-0000-4000-8000-000000000002/71000000-0000-4000-8000-000000000004/72000000-0000-4000-8000-000000000002.webp', 'server deletion returns the exact storage object path for cleanup');
select is((select pg_catalog.count(*) from public.listing_images where id = '73000000-0000-4000-8000-000000000002'), 0::bigint, 'server deletion removes the selected image metadata');
set local role authenticated;
select throws_ok($$select public.register_listing_image('70000000-0000-4000-8000-000000000001', '71000000-0000-4000-8000-000000000002', '72000000-0000-4000-8000-000000000005', '70000000-0000-4000-8000-000000000001/71000000-0000-4000-8000-000000000002/72000000-0000-4000-8000-000000000005.webp', 'No se debe añadir', 1024, 640, 480)$$, '42501', null, 'server RPC refuses image registration after listing became active');

set local role service_role;
update private.account_controls set account_status = 'suspended' where user_id = '70000000-0000-4000-8000-000000000001';
set local role authenticated;
select is(public.can_current_user_publish_listings(), false, 'suspended account is no longer eligible to publish');
select throws_ok($$select public.transition_listing('71000000-0000-4000-8000-000000000005', 'submit_for_review')$$, '42501', null, 'suspended seller cannot submit a draft');
set local role service_role;
update private.account_controls set account_status = 'active' where user_id = '70000000-0000-4000-8000-000000000001';
set local role authenticated;
select is(public.can_current_user_publish_listings(), true, 'restoring active account restores publication eligibility');

set local role anon;
set local request.jwt.claim.sub = '';
set local request.jwt.claim.role = 'anon';
set local request.jwt.claims = '{"role":"anon"}';
select is((select pg_catalog.count(*) from public.listings), 1::bigint, 'public feed excludes paused, draft, and pending listings');
select is((select pg_catalog.count(*) from public.listing_images), 1::bigint, 'public metadata remains only for the other active listing after a pause');
select is((select pg_catalog.count(*) from storage.objects where bucket_id = 'listing-images'), 1::bigint, 'public Storage access remains only for the other active listing after a pause');

select * from finish();
rollback;
