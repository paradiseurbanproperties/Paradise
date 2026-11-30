-- Fase 12: reseñas de transacciones verificadas con publicación de doble ciego.

create table public.reviews (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  transaction_id uuid not null references public.transactions (id) on delete restrict,
  reviewer_id uuid not null references public.profiles (id) on delete restrict,
  subject_id uuid not null references public.profiles (id) on delete restrict,
  reviewer_role text not null check (reviewer_role in ('buyer', 'seller')),
  subject_role text not null check (subject_role in ('buyer', 'seller')),
  rating smallint not null check (rating between 1 and 5),
  comment text not null check (pg_catalog.char_length(pg_catalog.btrim(comment)) between 5 and 1000),
  status text not null default 'active' check (status in ('active', 'hidden')),
  response text check (response is null or pg_catalog.char_length(pg_catalog.btrim(response)) between 5 and 500),
  response_at timestamptz,
  created_at timestamptz not null default pg_catalog.clock_timestamp(),
  updated_at timestamptz not null default pg_catalog.clock_timestamp(),
  constraint reviews_one_per_participant unique (transaction_id, reviewer_id),
  constraint reviews_no_self_review check (reviewer_id <> subject_id),
  constraint reviews_opposing_roles check (reviewer_role <> subject_role),
  constraint reviews_response_timestamp_pair check ((response is null) = (response_at is null))
);

create index reviews_subject_created_idx on public.reviews (subject_id, created_at desc, id desc);
create index reviews_transaction_idx on public.reviews (transaction_id);
create index reviews_active_subject_role_idx on public.reviews (subject_id, subject_role, rating)
  where status = 'active';

create table public.review_reports (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  review_id uuid not null references public.reviews (id) on delete restrict,
  reporter_id uuid not null references public.profiles (id) on delete restrict,
  reason_code text not null check (reason_code in (
    'harassment', 'personal_data', 'spam', 'irrelevant', 'discriminatory', 'fraudulent', 'other'
  )),
  details text not null default '' check (pg_catalog.char_length(details) <= 1000),
  status text not null default 'open' check (status in ('open', 'action_taken', 'dismissed')),
  resolution_code text check (resolution_code is null or resolution_code in ('review_hidden', 'no_violation', 'already_hidden')),
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default pg_catalog.clock_timestamp(),
  constraint review_reports_other_details check (
    reason_code <> 'other' or pg_catalog.char_length(pg_catalog.btrim(details)) between 20 and 1000
  ),
  constraint review_reports_resolution_status check (
    (status = 'open' and resolution_code is null and reviewed_by is null and reviewed_at is null)
    or (status = 'action_taken' and resolution_code = 'review_hidden' and reviewed_by is not null and reviewed_at is not null)
    or (status = 'dismissed' and resolution_code in ('no_violation', 'already_hidden') and reviewed_by is not null and reviewed_at is not null)
  )
);

create index review_reports_reporter_created_idx on public.review_reports (reporter_id, created_at desc);
create index review_reports_open_queue_idx on public.review_reports (created_at, id) where status = 'open';
create unique index review_reports_one_open_per_reporter_idx
  on public.review_reports (review_id, reporter_id) where status = 'open';

create table public.review_moderation_events (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  report_id uuid not null references public.review_reports (id) on delete restrict,
  review_id uuid not null references public.reviews (id) on delete restrict,
  actor_id uuid references public.profiles (id) on delete set null,
  event_type text not null check (event_type in ('reported', 'kept', 'hidden', 'already_hidden')),
  previous_review_status text check (previous_review_status is null or previous_review_status in ('active', 'hidden')),
  new_review_status text not null check (new_review_status in ('active', 'hidden')),
  resolution_code text check (resolution_code is null or resolution_code in ('review_hidden', 'no_violation', 'already_hidden')),
  created_at timestamptz not null default pg_catalog.clock_timestamp(),
  constraint review_moderation_events_shape check (
    (event_type = 'reported' and previous_review_status is null and new_review_status = 'active' and resolution_code is null)
    or (event_type = 'kept' and previous_review_status = 'active' and new_review_status = 'active' and resolution_code = 'no_violation')
    or (event_type = 'hidden' and previous_review_status = 'active' and new_review_status = 'hidden' and resolution_code = 'review_hidden')
    or (event_type = 'already_hidden' and previous_review_status = 'hidden' and new_review_status = 'hidden' and resolution_code = 'already_hidden')
  )
);

create index review_moderation_events_report_created_idx
  on public.review_moderation_events (report_id, created_at, id);

alter table public.reviews enable row level security;
alter table public.review_reports enable row level security;
alter table public.review_moderation_events enable row level security;

create function private.transaction_reviews_are_public(p_transaction_id uuid)
returns boolean
language sql
volatile
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.transactions as transactions
    join lateral (
      select history.changed_at
      from public.transaction_status_history as history
      where history.transaction_id = transactions.id and history.new_status = 'completed'
      order by history.changed_at desc, history.id desc
      limit 1
    ) as completed on true
    where transactions.id = p_transaction_id
      and transactions.channel = 'internal'
      and transactions.status = 'completed'
      and (
        (select pg_catalog.count(*) from public.reviews as reviews where reviews.transaction_id = transactions.id) >= 2
        or pg_catalog.statement_timestamp() >= completed.changed_at + interval '14 days'
      )
  );
$$;

revoke all on function private.transaction_reviews_are_public(uuid) from public, anon, authenticated, service_role;

create function private.can_moderate_review_case(p_report_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null
    and (select auth.jwt() ->> 'aal') = 'aal2'
    and exists (
      select 1 from public.user_roles as roles
      where roles.user_id = (select auth.uid()) and roles.role = 'admin'
    )
    and exists (
      select 1 from private.account_controls as controls
      where controls.user_id = (select auth.uid()) and controls.account_status = 'active'
    )
    and exists (
      select 1
      from public.review_reports as reports
      join public.reviews as reviews on reviews.id = reports.review_id
      where reports.id = p_report_id
        and reports.reporter_id is distinct from (select auth.uid())
        and reviews.reviewer_id is distinct from (select auth.uid())
        and reviews.subject_id is distinct from (select auth.uid())
    );
$$;

revoke all on function private.can_moderate_review_case(uuid) from public, anon, authenticated, service_role;
grant execute on function private.can_moderate_review_case(uuid) to authenticated;

create policy "Review reporters read their own cases"
on public.review_reports for select to authenticated
using (reporter_id = (select auth.uid()));

create policy "Unconflicted AAL2 moderators read review cases"
on public.review_reports for select to authenticated
using ((select private.can_moderate_review_case(id)));

create policy "Unconflicted AAL2 moderators read review audit events"
on public.review_moderation_events for select to authenticated
using ((select private.can_moderate_review_case(report_id)));

revoke all on table public.reviews, public.review_reports, public.review_moderation_events
  from public, anon, authenticated, service_role;
grant select (id, review_id, reason_code, details, status, resolution_code, created_at, reviewed_at)
  on public.review_reports to authenticated;
grant select on public.review_moderation_events to authenticated;

create view public.public_profile_reviews with (security_barrier = true) as
select
  reviews.id,
  subject.username as subject_username,
  reviewer.username as reviewer_username,
  reviewer.display_name as reviewer_display_name,
  reviews.reviewer_role,
  reviews.subject_role as reviewed_as,
  reviews.rating,
  reviews.comment,
  reviews.created_at,
  reviews.response,
  reviews.response_at
from public.reviews as reviews
join public.profiles as subject on subject.id = reviews.subject_id
join public.profiles as reviewer on reviewer.id = reviews.reviewer_id
where reviews.status = 'active'
  and private.transaction_reviews_are_public(reviews.transaction_id);

create view public.public_profile_review_stats with (security_barrier = true) as
select
  subject.username as profile_username,
  reviews.subject_role as reviewed_as,
  pg_catalog.count(*)::bigint as review_count,
  pg_catalog.round(pg_catalog.avg(reviews.rating)::numeric, 2) as average_rating,
  pg_catalog.count(*) filter (where reviews.rating = 1)::bigint as one_star_count,
  pg_catalog.count(*) filter (where reviews.rating = 2)::bigint as two_star_count,
  pg_catalog.count(*) filter (where reviews.rating = 3)::bigint as three_star_count,
  pg_catalog.count(*) filter (where reviews.rating = 4)::bigint as four_star_count,
  pg_catalog.count(*) filter (where reviews.rating = 5)::bigint as five_star_count
from public.reviews as reviews
join public.profiles as subject on subject.id = reviews.subject_id
where reviews.status = 'active'
  and private.transaction_reviews_are_public(reviews.transaction_id)
group by subject.username, reviews.subject_role;

revoke all on public.public_profile_reviews, public.public_profile_review_stats from public, anon, authenticated, service_role;
grant select on public.public_profile_reviews, public.public_profile_review_stats to anon, authenticated;

create function private.guard_review_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_transaction public.transactions%rowtype;
  v_completed_at timestamptz;
begin
  select transactions.* into v_transaction
  from public.transactions as transactions
  where transactions.id = new.transaction_id;
  select history.changed_at into v_completed_at
  from public.transaction_status_history as history
  where history.transaction_id = new.transaction_id and history.new_status = 'completed'
  order by history.changed_at desc, history.id desc
  limit 1;

  if not found or v_transaction.channel <> 'internal' or v_transaction.status <> 'completed'
     or v_completed_at is null
     or pg_catalog.statement_timestamp() >= v_completed_at + interval '14 days'
     or not private.user_is_eligible_to_publish(new.reviewer_id)
     or new.status <> 'active' or new.response is not null or new.response_at is not null then
    raise exception using errcode = '42501', message = 'review unavailable';
  end if;

  if new.reviewer_id = v_transaction.buyer_id then
    if new.subject_id <> v_transaction.seller_id or new.reviewer_role <> 'buyer' or new.subject_role <> 'seller' then
      raise exception using errcode = '42501', message = 'review participant mismatch';
    end if;
  elsif new.reviewer_id = v_transaction.seller_id then
    if new.subject_id <> v_transaction.buyer_id or new.reviewer_role <> 'seller' or new.subject_role <> 'buyer' then
      raise exception using errcode = '42501', message = 'review participant mismatch';
    end if;
  else
    raise exception using errcode = '42501', message = 'review participant mismatch';
  end if;
  return new;
end;
$$;

revoke all on function private.guard_review_insert() from public, anon, authenticated, service_role;
create trigger reviews_guard_insert
before insert on public.reviews
for each row execute function private.guard_review_insert();

create function private.guard_review_update()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_reason text := nullif(pg_catalog.current_setting('app.review_mutation_reason', true), '');
begin
  if row(old.id, old.transaction_id, old.reviewer_id, old.subject_id, old.reviewer_role,
      old.subject_role, old.rating, old.comment, old.created_at)
     is distinct from
     row(new.id, new.transaction_id, new.reviewer_id, new.subject_id, new.reviewer_role,
      new.subject_role, new.rating, new.comment, new.created_at) then
    raise exception using errcode = '42501', message = 'review content is immutable';
  end if;

  if old.status = 'active' and new.status = 'hidden' and v_reason = 'moderator_hidden'
     and old.response is not distinct from new.response
     and old.response_at is not distinct from new.response_at then
    return new;
  end if;

  if old.status = new.status and old.response is null and new.response is not null
     and new.response_at is not null and v_reason = 'subject_response' then
    return new;
  end if;

  raise exception using errcode = '42501', message = 'review transition not allowed';
end;
$$;

revoke all on function private.guard_review_update() from public, anon, authenticated, service_role;
create trigger reviews_guard_update
before update on public.reviews
for each row execute function private.guard_review_update();
create trigger reviews_set_updated_at
before update on public.reviews
for each row execute function private.set_updated_at();

create function private.guard_review_report_update()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_reason text := nullif(pg_catalog.current_setting('app.review_report_resolution', true), '');
begin
  if row(old.id, old.review_id, old.reporter_id, old.reason_code, old.details, old.created_at)
     is distinct from row(new.id, new.review_id, new.reporter_id, new.reason_code, new.details, new.created_at)
     or old.status <> 'open'
     or new.status not in ('action_taken', 'dismissed')
     or new.reviewed_by is distinct from (select auth.uid())
     or new.reviewed_at is null
     or new.resolution_code is distinct from v_reason then
    raise exception using errcode = '42501', message = 'review report transition not allowed';
  end if;
  return new;
end;
$$;

revoke all on function private.guard_review_report_update() from public, anon, authenticated, service_role;
create trigger review_reports_guard_update
before update on public.review_reports
for each row execute function private.guard_review_report_update();

create function private.reject_review_audit_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception using errcode = '42501', message = 'review audit events are append-only';
end;
$$;

revoke all on function private.reject_review_audit_mutation() from public, anon, authenticated, service_role;
create trigger review_moderation_events_append_only
before update or delete on public.review_moderation_events
for each row execute function private.reject_review_audit_mutation();

create function public.submit_transaction_review(
  p_transaction_id uuid,
  p_rating smallint,
  p_comment text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_id uuid := (select auth.uid());
  v_transaction public.transactions%rowtype;
  v_completed_at timestamptz;
  v_subject_id uuid;
  v_subject_role text;
  v_subject_username text;
  v_review_id uuid;
  v_comment text := pg_catalog.btrim(coalesce(p_comment, ''));
begin
  if v_actor_id is null then
    raise exception using errcode = '28000', message = 'authentication required';
  end if;
  if p_transaction_id is null or p_rating is null or p_rating not between 1 and 5
     or pg_catalog.char_length(v_comment) not between 5 and 1000 then
    raise exception using errcode = '22023', message = 'invalid review';
  end if;

  select transactions.* into v_transaction
  from public.transactions as transactions
  where transactions.id = p_transaction_id
  for update;
  if not found or v_transaction.channel <> 'internal' or v_transaction.status <> 'completed'
     or not private.user_is_eligible_to_publish(v_actor_id) then
    raise exception using errcode = '42501', message = 'review unavailable';
  end if;

  select history.changed_at into v_completed_at
  from public.transaction_status_history as history
  where history.transaction_id = p_transaction_id and history.new_status = 'completed'
  order by history.changed_at desc, history.id desc
  limit 1;
  if v_completed_at is null or pg_catalog.statement_timestamp() >= v_completed_at + interval '14 days' then
    raise exception using errcode = '55000', message = 'review window closed';
  end if;

  if v_actor_id = v_transaction.buyer_id then
    v_subject_id := v_transaction.seller_id;
    v_subject_role := 'seller';
  elsif v_actor_id = v_transaction.seller_id then
    v_subject_id := v_transaction.buyer_id;
    v_subject_role := 'buyer';
  else
    raise exception using errcode = '42501', message = 'review unavailable';
  end if;

  select profiles.username into v_subject_username
  from public.profiles as profiles where profiles.id = v_subject_id;
  insert into public.reviews (
    transaction_id, reviewer_id, subject_id, reviewer_role, subject_role, rating, comment
  ) values (
    v_transaction.id, v_actor_id, v_subject_id,
    case when v_actor_id = v_transaction.buyer_id then 'buyer' else 'seller' end,
    v_subject_role, p_rating, v_comment
  ) returning id into v_review_id;

  return pg_catalog.jsonb_build_object(
    'review_id', v_review_id,
    'subject_username', v_subject_username,
    'visible', private.transaction_reviews_are_public(v_transaction.id)
  );
end;
$$;

create function public.respond_to_transaction_review(p_review_id uuid, p_response text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_id uuid := (select auth.uid());
  v_review public.reviews%rowtype;
  v_response text := pg_catalog.btrim(coalesce(p_response, ''));
  v_subject_username text;
begin
  if v_actor_id is null then
    raise exception using errcode = '28000', message = 'authentication required';
  end if;
  if p_review_id is null or pg_catalog.char_length(v_response) not between 5 and 500 then
    raise exception using errcode = '22023', message = 'invalid review response';
  end if;

  select reviews.* into v_review from public.reviews as reviews where reviews.id = p_review_id for update;
  if not found or v_review.subject_id <> v_actor_id then
    raise exception using errcode = '42501', message = 'review response unavailable';
  end if;
  if v_review.status <> 'active' or not private.transaction_reviews_are_public(v_review.transaction_id)
     or v_review.response is not null or not private.user_is_eligible_to_publish(v_actor_id) then
    raise exception using errcode = '55000', message = 'review response unavailable';
  end if;

  select profiles.username into v_subject_username from public.profiles as profiles where profiles.id = v_actor_id;
  perform pg_catalog.set_config('app.review_mutation_reason', 'subject_response', true);
  update public.reviews
  set response = v_response, response_at = pg_catalog.clock_timestamp()
  where id = v_review.id;

  return pg_catalog.jsonb_build_object('review_id', v_review.id, 'subject_username', v_subject_username);
end;
$$;

create function public.report_transaction_review(
  p_review_id uuid,
  p_reason_code text,
  p_details text default ''
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_id uuid := (select auth.uid());
  v_review public.reviews%rowtype;
  v_details text := pg_catalog.btrim(coalesce(p_details, ''));
  v_report_id uuid;
begin
  if v_actor_id is null then
    raise exception using errcode = '28000', message = 'authentication required';
  end if;
  if p_reason_code is null or p_reason_code not in (
    'harassment', 'personal_data', 'spam', 'irrelevant', 'discriminatory', 'fraudulent', 'other'
  ) or pg_catalog.char_length(v_details) > 1000
     or (p_reason_code = 'other' and pg_catalog.char_length(v_details) < 20) then
    raise exception using errcode = '22023', message = 'invalid review report';
  end if;
  if not private.user_is_eligible_to_publish(v_actor_id) then
    raise exception using errcode = '42501', message = 'report unavailable';
  end if;

  select reviews.* into v_review from public.reviews as reviews where reviews.id = p_review_id for update;
  if not found or v_review.status <> 'active' or not private.transaction_reviews_are_public(v_review.transaction_id) then
    raise exception using errcode = '42501', message = 'report unavailable';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_actor_id::text, 0));
  if (select pg_catalog.count(*) from public.review_reports as reports
      where reports.reporter_id = v_actor_id and reports.created_at >= pg_catalog.statement_timestamp() - interval '24 hours') >= 10 then
    raise exception using errcode = '55000', message = 'review report limit reached';
  end if;

  insert into public.review_reports (review_id, reporter_id, reason_code, details)
  values (v_review.id, v_actor_id, p_reason_code, v_details)
  returning id into v_report_id;

  insert into public.review_moderation_events (
    report_id, review_id, actor_id, event_type, previous_review_status, new_review_status
  ) values (v_report_id, v_review.id, v_actor_id, 'reported', null, 'active');

  return v_report_id;
end;
$$;

create function public.moderate_transaction_review_report(
  p_report_id uuid,
  p_resolution_code text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_id uuid := (select auth.uid());
  v_report public.review_reports%rowtype;
  v_review public.reviews%rowtype;
  v_new_report_status text;
  v_new_review_status text;
  v_subject_username text;
begin
  if v_actor_id is null then
    raise exception using errcode = '28000', message = 'authentication required';
  end if;
  if not private.can_moderate_review_case(p_report_id) then
    raise exception using errcode = '42501', message = 'unconflicted administrator AAL2 required';
  end if;
  if p_resolution_code not in ('review_hidden', 'no_violation', 'already_hidden') then
    raise exception using errcode = '22023', message = 'invalid review resolution';
  end if;

  select reports.* into v_report from public.review_reports as reports where reports.id = p_report_id for update;
  if not found or v_report.status <> 'open' then
    raise exception using errcode = '42501', message = 'open review report unavailable';
  end if;
  select reviews.* into v_review from public.reviews as reviews where reviews.id = v_report.review_id for update;
  if not found then
    raise exception using errcode = '42501', message = 'review unavailable';
  end if;

  if p_resolution_code = 'review_hidden' and v_review.status = 'active' then
    v_new_report_status := 'action_taken';
    v_new_review_status := 'hidden';
    perform pg_catalog.set_config('app.review_mutation_reason', 'moderator_hidden', true);
    update public.reviews set status = 'hidden' where id = v_review.id;
  elsif p_resolution_code = 'no_violation' and v_review.status = 'active' then
    v_new_report_status := 'dismissed';
    v_new_review_status := 'active';
  elsif p_resolution_code = 'already_hidden' and v_review.status = 'hidden' then
    v_new_report_status := 'dismissed';
    v_new_review_status := 'hidden';
  else
    raise exception using errcode = '22023', message = 'review status conflicts with resolution';
  end if;

  perform pg_catalog.set_config('app.review_report_resolution', p_resolution_code, true);
  update public.review_reports
  set status = v_new_report_status,
      resolution_code = p_resolution_code,
      reviewed_by = v_actor_id,
      reviewed_at = pg_catalog.clock_timestamp()
  where id = v_report.id;

  insert into public.review_moderation_events (
    report_id, review_id, actor_id, event_type, previous_review_status, new_review_status, resolution_code
  ) values (
    v_report.id, v_review.id, v_actor_id,
    case p_resolution_code when 'review_hidden' then 'hidden' when 'no_violation' then 'kept' else 'already_hidden' end,
    v_review.status, v_new_review_status, p_resolution_code
  );

  select profiles.username into v_subject_username from public.profiles as profiles where profiles.id = v_review.subject_id;
  return pg_catalog.jsonb_build_object(
    'report_id', v_report.id, 'review_id', v_review.id,
    'report_status', v_new_report_status, 'review_status', v_new_review_status,
    'subject_username', v_subject_username
  );
end;
$$;

create function public.get_conversation_review_state(p_conversation_id uuid)
returns table (
  transaction_id uuid,
  review_window_ends_at timestamptz,
  can_review boolean,
  your_review_id uuid,
  your_rating smallint,
  your_comment text,
  your_review_status text,
  your_review_visible boolean,
  received_review_id uuid,
  received_reviewer_username text,
  received_reviewer_display_name text,
  received_rating smallint,
  received_comment text,
  received_at timestamptz,
  received_response text,
  received_response_at timestamptz,
  can_respond boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_actor_id uuid := (select auth.uid());
begin
  if v_actor_id is null then
    raise exception using errcode = '28000', message = 'authentication required';
  end if;
  if p_conversation_id is null then
    raise exception using errcode = '22023', message = 'conversation required';
  end if;

  return query
  select
    transactions.id,
    completed.changed_at + interval '14 days',
    own_review.id is null
      and pg_catalog.statement_timestamp() < completed.changed_at + interval '14 days'
      and private.user_is_eligible_to_publish(v_actor_id),
    own_review.id,
    own_review.rating,
    own_review.comment,
    own_review.status,
    coalesce(own_review.status = 'active' and private.transaction_reviews_are_public(transactions.id), false),
    received_review.id,
    reviewer.username,
    reviewer.display_name,
    received_review.rating,
    received_review.comment,
    received_review.created_at,
    received_review.response,
    received_review.response_at,
    received_review.id is not null and received_review.response is null
  from public.transactions as transactions
  join lateral (
    select history.changed_at
    from public.transaction_status_history as history
    where history.transaction_id = transactions.id and history.new_status = 'completed'
    order by history.changed_at desc, history.id desc
    limit 1
  ) as completed on true
  left join public.reviews as own_review
    on own_review.transaction_id = transactions.id and own_review.reviewer_id = v_actor_id
  left join public.reviews as received_review
    on received_review.transaction_id = transactions.id
    and received_review.subject_id = v_actor_id
    and received_review.status = 'active'
    and private.transaction_reviews_are_public(transactions.id)
  left join public.profiles as reviewer on reviewer.id = received_review.reviewer_id
  where transactions.conversation_id = p_conversation_id
    and transactions.channel = 'internal'
    and transactions.status = 'completed'
    and (transactions.buyer_id = v_actor_id or transactions.seller_id = v_actor_id);
end;
$$;

revoke all on function public.submit_transaction_review(uuid, smallint, text) from public, anon, authenticated, service_role;
revoke all on function public.respond_to_transaction_review(uuid, text) from public, anon, authenticated, service_role;
revoke all on function public.report_transaction_review(uuid, text, text) from public, anon, authenticated, service_role;
revoke all on function public.moderate_transaction_review_report(uuid, text) from public, anon, authenticated, service_role;
revoke all on function public.get_conversation_review_state(uuid) from public, anon, authenticated, service_role;
grant execute on function public.submit_transaction_review(uuid, smallint, text) to authenticated;
grant execute on function public.respond_to_transaction_review(uuid, text) to authenticated;
grant execute on function public.report_transaction_review(uuid, text, text) to authenticated;
grant execute on function public.moderate_transaction_review_report(uuid, text) to authenticated;
grant execute on function public.get_conversation_review_state(uuid) to authenticated;
