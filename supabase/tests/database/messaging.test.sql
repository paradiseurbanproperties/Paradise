begin;

create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
  ('96000000-0000-4000-8000-000000000001', 'message-seller@example.test', pg_catalog.now(), '{"username":"message_seller","display_name":"Vendedora Mensajes","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('96000000-0000-4000-8000-000000000002', 'message-buyer@example.test', pg_catalog.now(), '{"username":"message_buyer","display_name":"Compradora Mensajes","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('96000000-0000-4000-8000-000000000003', 'message-third@example.test', pg_catalog.now(), '{"username":"message_third","display_name":"Tercero Mensajes","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('96000000-0000-4000-8000-000000000004', 'message-admin@example.test', pg_catalog.now(), '{"username":"message_admin","display_name":"Admin Mensajes","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}'),
  ('96000000-0000-4000-8000-000000000005', 'message-pending@example.test', pg_catalog.now(), '{"username":"message_pending","display_name":"Pendiente Mensajes","terms_version":"draft-2026-11-28","privacy_version":"draft-2026-11-28"}');

insert into public.user_roles (user_id, role)
values ('96000000-0000-4000-8000-000000000004', 'admin');

insert into public.verification_requests (user_id, status, reviewed_at, closed_at) values
  ('96000000-0000-4000-8000-000000000001', 'approved', pg_catalog.now(), pg_catalog.now()),
  ('96000000-0000-4000-8000-000000000002', 'approved', pg_catalog.now(), pg_catalog.now()),
  ('96000000-0000-4000-8000-000000000003', 'approved', pg_catalog.now(), pg_catalog.now());

insert into public.listings (
  id, seller_id, category_id, title, description, physical_condition,
  circularity_type, price_mxn_minor, status
) values
  ('96100000-0000-4000-8000-000000000001', '96000000-0000-4000-8000-000000000001', (select id from public.categories where slug = 'tecnologia'), 'Cámara circular', 'Cámara digital en buen estado lista para una segunda vida.', 'good', 'reused', 420000, 'active'),
  ('96100000-0000-4000-8000-000000000002', '96000000-0000-4000-8000-000000000001', (select id from public.categories where slug = 'tecnologia'), 'Lente circular', 'Lente usado en buen estado con accesorios originales.', 'good', 'reused', 120000, 'active'),
  ('96100000-0000-4000-8000-000000000003', '96000000-0000-4000-8000-000000000001', (select id from public.categories where slug = 'tecnologia'), 'Trípode en borrador', 'Trípode usado en buen estado y listo para restauración.', 'fair', 'restored', 35000, 'draft');

create temporary table messaging_test_state (
  conversation_id uuid,
  first_message_id uuid,
  second_message_id uuid,
  third_message_id uuid,
  seller_notification_id uuid,
  buyer_notification_id uuid,
  report_id uuid
);
grant all on messaging_test_state to authenticated;

select ok((select relrowsecurity from pg_catalog.pg_class where oid = 'public.conversations'::regclass), 'RLS is enabled on conversations');
select ok((select relrowsecurity from pg_catalog.pg_class where oid = 'public.conversation_participants'::regclass), 'RLS is enabled on conversation participants');
select ok((select relrowsecurity from pg_catalog.pg_class where oid = 'public.messages'::regclass), 'RLS is enabled on messages');
select ok((select relrowsecurity from pg_catalog.pg_class where oid = 'public.notifications'::regclass), 'RLS is enabled on notifications');
select ok((select relrowsecurity from pg_catalog.pg_class where oid = 'public.user_blocks'::regclass), 'RLS is enabled on user blocks');
select ok((select relrowsecurity from pg_catalog.pg_class where oid = 'public.conversation_reports'::regclass), 'RLS is enabled on conversation reports');
select ok(not has_table_privilege('authenticated', 'public.messages', 'INSERT'), 'authenticated clients cannot insert messages directly');
select ok(not has_table_privilege('authenticated', 'public.messages', 'UPDATE'), 'authenticated clients cannot edit message history');
select ok(not has_table_privilege('authenticated', 'public.messages', 'DELETE'), 'authenticated clients cannot delete message history');
select ok(not has_table_privilege('authenticated', 'public.notifications', 'INSERT'), 'authenticated clients cannot create notifications');
select ok(not has_table_privilege('authenticated', 'public.notifications', 'UPDATE'), 'authenticated clients cannot directly mark notifications read');
select ok(not has_table_privilege('authenticated', 'public.notifications', 'DELETE'), 'authenticated clients cannot delete notifications');
select ok(not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'notifications' and column_name = 'body'), 'notifications never copy private message bodies');
select ok(not has_table_privilege('authenticated', 'public.conversations', 'INSERT'), 'authenticated clients cannot create conversations directly');
select ok(not has_table_privilege('authenticated', 'private.message_send_limits', 'SELECT'), 'clients cannot inspect private rate-limit state');
select ok(not has_function_privilege('anon', 'public.start_listing_conversation(uuid,text,uuid)', 'EXECUTE'), 'anonymous visitors cannot start conversations');
select ok(not has_function_privilege('anon', 'public.send_conversation_message(uuid,text,uuid)', 'EXECUTE'), 'anonymous visitors cannot send messages');
select ok(not has_function_privilege('anon', 'public.list_my_conversations(integer)', 'EXECUTE'), 'anonymous visitors cannot query the conversation inbox');
select ok(not has_function_privilege('anon', 'public.list_my_notifications(integer)', 'EXECUTE'), 'anonymous visitors cannot query notifications');
select ok(not has_function_privilege('anon', 'public.mark_notifications_read(uuid[])', 'EXECUTE'), 'anonymous visitors cannot mark notifications read');
select ok(exists (select 1 from pg_catalog.pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages'), 'messages are included in the Realtime publication');
select ok(exists (select 1 from pg_catalog.pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notifications'), 'notifications are included in the Realtime publication');
select ok(exists (select 1 from pg_catalog.pg_policies where schemaname = 'realtime' and tablename = 'messages' and policyname = 'Conversation participants may join private realtime topics' and cmd = 'SELECT'), 'private topic joins have a participant-scoped select policy');
select ok(exists (select 1 from pg_catalog.pg_policies where schemaname = 'realtime' and tablename = 'messages' and policyname = 'Users may join their private notification topic' and cmd = 'SELECT'), 'private notification topics require the owning user');
select ok(not exists (select 1 from pg_catalog.pg_policies where schemaname = 'realtime' and tablename = 'messages' and cmd = 'INSERT'), 'clients cannot Broadcast arbitrary messages');

set local role authenticated;
set local request.jwt.claim.sub = '96000000-0000-4000-8000-000000000002';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"96000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}';

select lives_ok(
  $$insert into messaging_test_state (conversation_id, first_message_id)
    select conversation_id, message_id
    from public.start_listing_conversation('96100000-0000-4000-8000-000000000001', 'Hola, ¿sigue disponible la cámara?', '96200000-0000-4000-8000-000000000001')$$,
  'a verified buyer can start a conversation for an active listing'
);
select is((select pg_catalog.count(*) from public.conversations), 1::bigint, 'the conversation is created once');
select is((select pg_catalog.count(*) from public.messages), 1::bigint, 'the first message persists atomically');
select is((select pg_catalog.count(*) from public.notifications), 0::bigint, 'the sender cannot read the recipient notification');
select is((select pg_catalog.count(*) from public.conversation_participants), 1::bigint, 'the buyer sees only their own participant row');
select is((select listing_title_snapshot from public.conversations limit 1), 'Cámara circular', 'conversation stores a product title snapshot');
select is((select pg_catalog.count(*) from public.list_my_conversations(0)), 1::bigint, 'the inbox clamps a zero page size and returns only the buyer conversation');
select is((select other_display_name from public.list_my_conversations()), 'Vendedora Mensajes', 'inbox exposes only the other participant public display name');
select is((select unread_count from public.list_my_conversations()), 0::bigint, 'the buyer initial message is read by its sender');
select is(
  (select message_id from public.start_listing_conversation('96100000-0000-4000-8000-000000000001', 'Hola, ¿sigue disponible la cámara?', '96200000-0000-4000-8000-000000000001')),
  (select first_message_id from messaging_test_state),
  'retrying the same initial message is idempotent'
);
select is((select pg_catalog.count(*) from public.messages), 1::bigint, 'idempotent start does not duplicate the initial message');
select is((select pg_catalog.count(*) from public.notifications), 0::bigint, 'sender cannot use RLS to inspect the other participant notification');
reset role;
set local role authenticated;
set local request.jwt.claim.sub = '96000000-0000-4000-8000-000000000001';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"96000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
select throws_ok(
  $$select * from public.start_listing_conversation('96100000-0000-4000-8000-000000000001', 'Quiero comprar mi propio artículo.', '96200000-0000-4000-8000-000000000002')$$,
  '42501', null, 'a seller cannot contact themselves'
);
reset role;
set local role authenticated;
set local request.jwt.claim.sub = '96000000-0000-4000-8000-000000000002';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"96000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}';
select throws_ok(
  $$select * from public.start_listing_conversation('96100000-0000-4000-8000-000000000003', 'Me interesa el trípode.', '96200000-0000-4000-8000-000000000003')$$,
  '42501', null, 'a draft listing cannot receive a conversation'
);
reset role;
set local role authenticated;
set local request.jwt.claim.sub = '96000000-0000-4000-8000-000000000005';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"96000000-0000-4000-8000-000000000005","role":"authenticated","aal":"aal1"}';
select throws_ok(
  $$select * from public.start_listing_conversation('96100000-0000-4000-8000-000000000002', 'Me interesa el lente.', '96200000-0000-4000-8000-000000000011')$$,
  '42501', null, 'an unverified user cannot initiate commercial messaging'
);
reset role;
set local role authenticated;
set local request.jwt.claim.sub = '96000000-0000-4000-8000-000000000002';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"96000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}';
select throws_ok(
  $$insert into public.conversations (listing_id, buyer_id, seller_id, listing_title_snapshot) values ('96100000-0000-4000-8000-000000000001', '96000000-0000-4000-8000-000000000002', '96000000-0000-4000-8000-000000000001', 'Cámara circular')$$,
  '42501', null, 'clients cannot bypass the start conversation RPC'
);
select throws_ok(
  $$insert into public.messages (conversation_id, sender_id, client_message_id, body) values ((select conversation_id from messaging_test_state limit 1), '96000000-0000-4000-8000-000000000002', '96200000-0000-4000-8000-000000000012', 'Mensaje directo no autorizado.')$$,
  '42501', null, 'clients cannot bypass the send message RPC'
);
select lives_ok(
  $$update messaging_test_state set second_message_id = (
    select message_id from public.send_conversation_message((select conversation_id from messaging_test_state limit 1), pg_catalog.repeat('B', 180), '96200000-0000-4000-8000-000000000004')
  )$$,
  'a participant can send a validated message through the RPC'
);
select is(
  (select message_id from public.send_conversation_message((select conversation_id from messaging_test_state limit 1), pg_catalog.repeat('B', 180), '96200000-0000-4000-8000-000000000004')),
  (select second_message_id from messaging_test_state),
  'retrying the same send key returns the original message'
);
select is((select pg_catalog.count(*) from public.messages), 2::bigint, 'a retry does not create a duplicate message');
select lives_ok(
  $$select public.mark_conversation_read((select conversation_id from messaging_test_state limit 1), (select second_message_id from messaging_test_state))$$,
  'a participant can advance their read cursor to a message in the conversation'
);
select is(
  (select last_read_message_id from public.conversation_participants where conversation_id = (select conversation_id from messaging_test_state limit 1)),
  (select second_message_id from messaging_test_state),
  'the read cursor is stored for this participant only'
);
select is(public.set_conversation_archived((select conversation_id from messaging_test_state limit 1), true), true, 'a participant can archive their inbox row');
select ok((select archived_at is not null from public.conversation_participants where conversation_id = (select conversation_id from messaging_test_state limit 1)), 'archive state is private to the participant');

reset role;
set local role authenticated;
set local request.jwt.claim.sub = '96000000-0000-4000-8000-000000000001';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"96000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
select is((select pg_catalog.count(*) from public.conversations), 1::bigint, 'the seller can read the conversation');
select is((select pg_catalog.count(*) from public.messages), 2::bigint, 'the seller can read persisted messages');
select is((select unread_count from public.list_my_conversations()), 2::bigint, 'seller inbox counts only messages after their read cursor');
select is((select pg_catalog.char_length(latest_message_preview) from public.list_my_conversations()), 160, 'inbox message previews are truncated to 160 characters');
select is((select latest_message_preview from public.list_my_conversations()), pg_catalog.repeat('B', 160), 'inbox returns the newest message preview');
select is((select pg_catalog.count(*) from public.notifications), 2::bigint, 'seller receives one private notification for each buyer message');
select is((select pg_catalog.count(*) from public.list_my_notifications()), 2::bigint, 'seller notification inbox lists only their messages received');
select is((select actor_display_name from public.list_my_notifications(1)), 'Compradora Mensajes', 'notification identifies the message sender by public name');
select is((select listing_title from public.list_my_notifications(1)), 'Cámara circular', 'notification links to the listing snapshot without a body');
update messaging_test_state set seller_notification_id = (
  select notifications.id from public.notifications as notifications
  where notifications.message_id = (select first_message_id from messaging_test_state limit 1)
);
select lives_ok(
  $$update messaging_test_state set third_message_id = (
    select message_id from public.send_conversation_message((select conversation_id from messaging_test_state limit 1), 'Sí, la batería está incluida.', '96200000-0000-4000-8000-000000000005')
  )$$,
  'the other participant can reply'
);

reset role;
set local role authenticated;
set local request.jwt.claim.sub = '96000000-0000-4000-8000-000000000002';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"96000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}';
select ok((select archived_at is null from public.conversation_participants where conversation_id = (select conversation_id from messaging_test_state limit 1)), 'an incoming message restores an archived conversation');
select is((select unread_count from public.list_my_conversations()), 1::bigint, 'buyer inbox counts the seller reply as unread');
select is((select latest_message_preview from public.list_my_conversations()), 'Sí, la batería está incluida.', 'inbox preview updates to the latest reply');
select is((select pg_catalog.count(*) from public.notifications), 1::bigint, 'buyer can read only the notification about the seller reply');
select is((select actor_display_name from public.list_my_notifications()), 'Vendedora Mensajes', 'notification exposes the sender public name and no private profile fields');
update messaging_test_state set buyer_notification_id = (
  select notifications.id from public.notifications as notifications
  where notifications.message_id = (select third_message_id from messaging_test_state limit 1)
);
select is(public.mark_notifications_read(array[(select seller_notification_id from messaging_test_state limit 1)]), 0, 'a participant cannot mark another user notification as read');
select is(public.mark_notifications_read(array[(select buyer_notification_id from messaging_test_state limit 1)]), 1, 'a user can mark their own notification as read');
select ok((select read_at is not null from public.notifications where id = (select buyer_notification_id from messaging_test_state limit 1)), 'read state is persisted for the notification owner');
select is(public.mark_notifications_read(array[(select buyer_notification_id from messaging_test_state limit 1)]), 0, 'marking a notification read is idempotent');
select throws_ok($$select public.mark_notifications_read(array[]::uuid[])$$, '22023', null, 'empty notification batches are rejected');
select lives_ok(
  $$update messaging_test_state set report_id = (
    select public.report_conversation_user((select conversation_id from messaging_test_state limit 1), 'spam', 'El vendedor envió mensajes repetidos.', (select third_message_id from messaging_test_state))
  )$$,
  'a participant can report a message from the other participant'
);
select is((select pg_catalog.count(*) from public.conversation_reports), 1::bigint, 'reporter can read their own report');
select is((select reported_message_id from public.conversation_reports), (select third_message_id from messaging_test_state), 'report stores only a reference to the reported message');
select is((select details from public.conversation_reports), 'El vendedor envió mensajes repetidos.', 'report stores reporter details without copying message text');

select is(
  (select pg_catalog.count(*) from generate_series(1, 18) as attempt(number)
    cross join lateral public.send_conversation_message(
      (select conversation_id from messaging_test_state limit 1),
      'Mensaje de prueba ' || attempt.number,
      ('96300000-0000-4000-8000-' || pg_catalog.lpad(attempt.number::text, 12, '0'))::uuid
    ) as sent
    where not sent.rate_limited),
  18::bigint,
  'the user can send up to the twenty message rolling-window limit'
);
select ok((select rate_limited from public.send_conversation_message((select conversation_id from messaging_test_state limit 1), 'Este mensaje debe esperar.', '96200000-0000-4000-8000-000000000006')), 'messages over the rate limit are rejected');
select ok((select rate_limited from public.start_listing_conversation('96100000-0000-4000-8000-000000000002', 'El límite debe impedir abrir otra conversación.', '96200000-0000-4000-8000-000000000013')), 'conversation creation shares the per-user message limit');
select is((select pg_catalog.count(*) from public.conversations), 1::bigint, 'a rate-limited start does not leave an empty conversation');

reset role;
select ok(not has_table_privilege('authenticated', 'private.message_send_limits', 'SELECT'), 'rate-limit state is not exposed to API users');
select ok(not has_table_privilege('authenticated', 'private.conversation_audit_events', 'SELECT'), 'conversation audit events are not exposed to API users');

set local role authenticated;
set local request.jwt.claim.sub = '96000000-0000-4000-8000-000000000003';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"96000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal1"}';
select is((select pg_catalog.count(*) from public.conversations), 0::bigint, 'an unrelated third user cannot discover conversations');
select is((select pg_catalog.count(*) from public.messages), 0::bigint, 'an unrelated third user cannot read messages by known conversation ID');
select is((select pg_catalog.count(*) from public.list_my_conversations()), 0::bigint, 'an unrelated third user receives an empty inbox');
select is((select pg_catalog.count(*) from public.notifications), 0::bigint, 'an unrelated third user cannot discover notifications by known ID');
select is((select pg_catalog.count(*) from public.list_my_notifications()), 0::bigint, 'an unrelated third user receives an empty notification inbox');
select throws_ok($$select * from public.admin_open_conversation_reports()$$, '42501', null, 'a user without moderation scope cannot read message reports');
select throws_ok($$select public.mark_conversation_read((select conversation_id from messaging_test_state limit 1), (select first_message_id from messaging_test_state))$$, '42501', null, 'a third party cannot mark messages read');
select throws_ok($$select * from public.send_conversation_message((select conversation_id from messaging_test_state limit 1), 'Mensaje no autorizado.', '96200000-0000-4000-8000-000000000007')$$, '42501', null, 'a third party cannot send into another conversation');
select throws_ok($$select public.report_conversation_user((select conversation_id from messaging_test_state limit 1), 'spam', '', null)$$, '42501', null, 'a third party cannot report a private conversation');

reset role;
set local role authenticated;
set local request.jwt.claim.sub = '96000000-0000-4000-8000-000000000004';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"96000000-0000-4000-8000-000000000004","role":"authenticated","aal":"aal2"}';
select is((select pg_catalog.count(*) from public.conversations), 0::bigint, 'admin has no general conversation access');
select is((select pg_catalog.count(*) from public.messages), 0::bigint, 'admin has no general message access');
select is((select pg_catalog.count(*) from public.list_my_conversations()), 0::bigint, 'admin has no global inbox access');
select is((select pg_catalog.count(*) from public.notifications), 0::bigint, 'admin has no general notification access');
select is((select pg_catalog.count(*) from public.conversation_reports), 0::bigint, 'admin has no unscoped report access');
select throws_ok($$select * from public.send_conversation_message((select conversation_id from messaging_test_state limit 1), 'Mensaje administrativo no autorizado.', '96200000-0000-4000-8000-000000000008')$$, '42501', null, 'admin cannot send as an unlisted participant');

reset role;
set local role authenticated;
set local request.jwt.claim.sub = '96000000-0000-4000-8000-000000000004';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"96000000-0000-4000-8000-000000000004","role":"authenticated","aal":"aal1"}';
select throws_ok($$select * from public.admin_open_conversation_reports()$$, '42501', null, 'AAL1 admin cannot read message reports');
select throws_ok($$select public.moderate_conversation_report((select report_id from messaging_test_state), 'dismissed')$$, '42501', null, 'AAL1 admin cannot resolve message reports');
set local request.jwt.claims = '{"sub":"96000000-0000-4000-8000-000000000004","role":"authenticated","aal":"aal2"}';
select is((select pg_catalog.count(*) from public.admin_open_conversation_reports()), 1::bigint, 'AAL2 admin can see the open message report');
select is((select message_body from public.admin_open_conversation_reports()), 'Sí, la batería está incluida.', 'the report queue exposes only the specifically reported message');
select is(public.moderate_conversation_report((select report_id from public.admin_open_conversation_reports()), 'dismissed'), true, 'AAL2 admin can resolve an open message report');
select throws_ok($$select public.moderate_conversation_report((select report_id from messaging_test_state), 'reviewed')$$, '22023', null, 'resolved message reports cannot be decided twice');
reset role;
set local role service_role;
select is((select status from public.conversation_reports), 'dismissed', 'resolution is stored with the report');
select is((select new_status from private.conversation_report_moderation_events), 'dismissed', 'resolution is recorded in the private audit log');
select ok(not has_table_privilege('authenticated', 'private.conversation_report_moderation_events', 'SELECT'), 'moderation audit remains private');

reset role;
set local role authenticated;
set local request.jwt.claim.sub = '96000000-0000-4000-8000-000000000002';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"96000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}';
select is(public.set_conversation_blocked((select conversation_id from messaging_test_state limit 1), true), true, 'a participant can block the other participant');
select is((select pg_catalog.count(*) from public.user_blocks), 1::bigint, 'only the blocker sees their own block record');
select throws_ok($$select * from public.send_conversation_message((select conversation_id from messaging_test_state limit 1), 'Mensaje posterior al bloqueo.', '96200000-0000-4000-8000-000000000009')$$, '42501', null, 'the blocker cannot send new messages after blocking');

reset role;
set local role authenticated;
set local request.jwt.claim.sub = '96000000-0000-4000-8000-000000000001';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"96000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
select is((select pg_catalog.count(*) from public.user_blocks), 0::bigint, 'the blocked participant cannot inspect who blocked them');
select is((select pg_catalog.count(*) from public.messages), 21::bigint, 'blocking preserves existing conversation history');
select throws_ok($$select * from public.send_conversation_message((select conversation_id from messaging_test_state limit 1), 'Mensaje del usuario bloqueado.', '96200000-0000-4000-8000-000000000010')$$, '42501', null, 'the other participant also cannot send while blocked');

select * from finish();
rollback;
