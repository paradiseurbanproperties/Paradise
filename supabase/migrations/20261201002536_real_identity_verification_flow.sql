-- Separate real identity submissions from the local fictitious-only demo.
-- Private identity fields and document bytes are erased after final review retention.

alter table public.verification_requests
  drop constraint verification_requests_is_demo_check;
alter table public.verification_requests
  add constraint verification_requests_is_demo_check check (is_demo in (true, false));

alter table public.verification_reviews
  drop constraint verification_reviews_reason_code_check;
alter table public.verification_reviews
  add constraint verification_reviews_reason_code_check check (reason_code in (
    'demo_fixture_reviewed', 'image_unreadable', 'missing_information', 'inconsistent_demo',
    'document_matches', 'details_mismatch', 'document_expired', 'other'
  ));

create table private.verification_identity_details (
  request_id uuid primary key references public.verification_requests (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  full_name text not null check (char_length(full_name) between 2 and 120),
  date_of_birth date not null check (date_of_birth >= date '1900-01-01'),
  residential_address text not null check (char_length(residential_address) between 5 and 300),
  consent_version text not null check (consent_version = 'identity-review-v1'),
  consented_at timestamptz not null default pg_catalog.now(),
  retention_at timestamptz not null default (pg_catalog.now() + interval '7 days'),
  created_at timestamptz not null default pg_catalog.now()
);

alter table private.verification_identity_details enable row level security;
revoke all on table private.verification_identity_details from public, anon, authenticated, service_role;
create index verification_identity_details_retention_idx
  on private.verification_identity_details (retention_at);

create table private.verification_detail_access_events (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  request_id uuid references public.verification_requests (id) on delete set null,
  actor_id uuid references auth.users (id) on delete set null,
  outcome text not null check (outcome in ('viewed', 'denied')),
  reason_code text check (reason_code is null or reason_code in (
    'unauthorized_actor', 'request_not_pending', 'details_unavailable'
  )),
  created_at timestamptz not null default pg_catalog.now()
);
alter table private.verification_detail_access_events enable row level security;
revoke all on table private.verification_detail_access_events from public, anon, authenticated, service_role;
create index verification_detail_access_actor_created_idx
  on private.verification_detail_access_events (actor_id, created_at desc);
create index verification_detail_access_request_created_idx
  on private.verification_detail_access_events (request_id, created_at desc);

drop policy if exists "AAL2 administrators read the verification queue" on public.verification_requests;
create policy "AAL2 verification staff read the verification queue"
on public.verification_requests for select to authenticated
using (
  private.current_user_has_active_aal2_admin_permission('verification')
);

create or replace function public.submit_real_identity_verification(
  p_object_path text,
  p_byte_size integer,
  p_full_name text,
  p_date_of_birth date,
  p_residential_address text,
  p_consent_version text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_request_id uuid;
  v_email_confirmed_at timestamptz;
  v_recent_submissions bigint;
begin
  if v_user_id is null then
    raise exception using errcode = '28000', message = 'authentication required';
  end if;
  select users.email_confirmed_at into v_email_confirmed_at
  from auth.users as users where users.id = v_user_id;
  if v_email_confirmed_at is null then
    raise exception using errcode = '42501', message = 'confirmed email required';
  end if;
  if not exists (
    select 1 from private.account_controls as controls
    where controls.user_id = v_user_id and controls.account_status = 'active'
  ) then
    raise exception using errcode = '42501', message = 'active account required';
  end if;
  if p_byte_size is null or p_byte_size < 1 or p_byte_size > 4194304
    or p_object_path is null
    or p_object_path !~ ('^' || v_user_id::text || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$')
    or p_full_name is null or char_length(pg_catalog.btrim(p_full_name)) not between 2 and 120
    or p_date_of_birth is null or p_date_of_birth < date '1900-01-01' or p_date_of_birth >= current_date
    or p_residential_address is null or char_length(pg_catalog.btrim(p_residential_address)) not between 5 and 300
    or p_consent_version is distinct from 'identity-review-v1' then
    raise exception using errcode = '22023', message = 'invalid verification submission';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_user_id::text, 606));
  if exists (
    select 1 from public.verification_requests as requests
    where requests.user_id = v_user_id and requests.status = 'approved'
  ) then
    raise exception using errcode = '55000', message = 'verification already approved';
  end if;
  if exists (
    select 1 from public.verification_requests as requests
    where requests.user_id = v_user_id and requests.status = 'pending_review'
  ) then
    raise exception using errcode = '55000', message = 'verification already pending';
  end if;
  select pg_catalog.count(*) into v_recent_submissions
  from public.verification_requests as requests
  where requests.user_id = v_user_id
    and requests.created_at > pg_catalog.now() - interval '24 hours';
  if v_recent_submissions >= 3 then
    raise exception using errcode = '42501', message = 'verification submission limit reached';
  end if;
  if not exists (
    select 1 from storage.objects as objects
    where objects.bucket_id = 'identity-documents'
      and objects.name = p_object_path
      and objects.metadata ->> 'mimetype' = 'image/jpeg'
      and objects.metadata ->> 'size' = p_byte_size::text
  ) then
    raise exception using errcode = '22023', message = 'verification document is unavailable';
  end if;

  insert into public.verification_requests (user_id, status, is_demo)
  values (v_user_id, 'pending_review', false)
  returning id into v_request_id;
  insert into public.verification_documents (request_id, user_id, object_path, content_type, byte_size)
  values (v_request_id, v_user_id, p_object_path, 'image/jpeg', p_byte_size);
  insert into private.verification_identity_details (
    request_id, user_id, full_name, date_of_birth, residential_address, consent_version
  ) values (
    v_request_id, v_user_id, pg_catalog.btrim(p_full_name), p_date_of_birth,
    pg_catalog.btrim(p_residential_address), p_consent_version
  );
  return v_request_id;
end;
$$;

revoke all on function public.submit_real_identity_verification(text, integer, text, date, text, text)
  from public, anon, authenticated, service_role;
grant execute on function public.submit_real_identity_verification(text, integer, text, date, text, text)
  to authenticated;

create or replace function public.read_identity_verification_details(p_request_id uuid)
returns table (full_name text, date_of_birth date, residential_address text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_id uuid := auth.uid();
  v_request_user_id uuid;
begin
  if v_actor_id is null
    or (select auth.jwt() ->> 'aal') is distinct from 'aal2'
    or not private.user_has_admin_scope(v_actor_id, 'verification') then
    insert into private.verification_detail_access_events (request_id, actor_id, outcome, reason_code)
    values (p_request_id, v_actor_id, 'denied', 'unauthorized_actor');
    raise exception using errcode = '42501', message = 'verification administrator with aal2 required';
  end if;
  select requests.user_id into v_request_user_id
  from public.verification_requests as requests
  where requests.id = p_request_id and requests.status = 'pending_review' and requests.is_demo = false
  for share;
  if v_request_user_id is null or v_request_user_id = v_actor_id then
    insert into private.verification_detail_access_events (request_id, actor_id, outcome, reason_code)
    values (p_request_id, v_actor_id, 'denied', 'request_not_pending');
    raise exception using errcode = '42501', message = 'verification details unavailable';
  end if;
  return query
  select details.full_name, details.date_of_birth, details.residential_address
  from private.verification_identity_details as details
  where details.request_id = p_request_id and details.retention_at > pg_catalog.now();
  if not found then
    insert into private.verification_detail_access_events (request_id, actor_id, outcome, reason_code)
    values (p_request_id, v_actor_id, 'denied', 'details_unavailable');
    raise exception using errcode = 'P0002', message = 'verification details unavailable';
  end if;
  insert into private.verification_detail_access_events (request_id, actor_id, outcome)
  values (p_request_id, v_actor_id, 'viewed');
end;
$$;

revoke all on function public.read_identity_verification_details(uuid) from public, anon, authenticated, service_role;
grant execute on function public.read_identity_verification_details(uuid) to authenticated;

create or replace function public.get_my_verification_data()
returns table (
  request_id uuid,
  status text,
  is_demo boolean,
  created_at timestamptz,
  reviewed_at timestamptz,
  full_name text,
  date_of_birth date,
  residential_address text,
  consent_version text,
  consented_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select requests.id, requests.status, requests.is_demo, requests.created_at, requests.reviewed_at,
    details.full_name, details.date_of_birth, details.residential_address,
    details.consent_version, details.consented_at
  from public.verification_requests as requests
  left join private.verification_identity_details as details
    on details.request_id = requests.id and details.retention_at > pg_catalog.now()
  where requests.user_id = (select auth.uid())
  order by requests.created_at desc
  limit 30
$$;
revoke all on function public.get_my_verification_data() from public, anon, authenticated, service_role;
grant execute on function public.get_my_verification_data() to authenticated;

create or replace function public.review_identity_verification(
  p_request_id uuid,
  p_decision text,
  p_reason_code text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reviewer_id uuid := auth.uid();
  v_applicant_id uuid;
  v_current_status text;
  v_is_demo boolean;
  v_review_id uuid;
begin
  if v_reviewer_id is null
    or (select auth.jwt() ->> 'aal') is distinct from 'aal2'
    or not private.user_has_admin_scope(v_reviewer_id, 'verification') then
    raise exception using errcode = '42501', message = 'verification administrator with aal2 required';
  end if;
  if p_decision is null or p_reason_code is null
    or p_decision not in ('approved', 'rejected', 'resubmission_required', 'revoked') then
    raise exception using errcode = '22023', message = 'invalid review decision';
  end if;
  select requests.user_id, requests.status, requests.is_demo
  into v_applicant_id, v_current_status, v_is_demo
  from public.verification_requests as requests
  where requests.id = p_request_id
  for update;
  if v_applicant_id is null then
    raise exception using errcode = 'P0002', message = 'verification request not found';
  end if;
  if v_applicant_id = v_reviewer_id then
    raise exception using errcode = '42501', message = 'self review is not allowed';
  end if;
  if (v_current_status = 'pending_review' and p_decision = 'revoked')
    or (v_current_status <> 'pending_review' and not (v_current_status = 'approved' and p_decision = 'revoked')) then
    raise exception using errcode = '55000', message = 'invalid verification state transition';
  end if;
  if (v_is_demo and p_reason_code not in ('demo_fixture_reviewed', 'image_unreadable', 'missing_information', 'inconsistent_demo', 'other'))
    or (not v_is_demo and p_reason_code not in ('document_matches', 'image_unreadable', 'missing_information', 'details_mismatch', 'document_expired', 'other')) then
    raise exception using errcode = '22023', message = 'invalid review reason';
  end if;
  insert into public.verification_reviews (request_id, applicant_id, reviewer_id, decision, reason_code)
  values (p_request_id, v_applicant_id, v_reviewer_id, p_decision, p_reason_code)
  returning id into v_review_id;
  update public.verification_requests
  set status = p_decision, reviewed_at = pg_catalog.now(), closed_at = pg_catalog.now()
  where id = p_request_id;
  update public.verification_documents
  set retention_at = pg_catalog.now() + interval '24 hours'
  where request_id = p_request_id;
  update private.verification_identity_details
  set retention_at = pg_catalog.now() + interval '24 hours'
  where request_id = p_request_id;
  return v_review_id;
end;
$$;
revoke all on function public.review_identity_verification(uuid, text, text) from public, anon, authenticated, service_role;
grant execute on function public.review_identity_verification(uuid, text, text) to authenticated;

create or replace function public.begin_verification_document_access(p_request_id uuid, p_actor_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_document_id uuid;
  v_object_path text;
  v_attempt_id uuid;
  v_reason_code text;
  v_allowed boolean := false;
  v_recent_attempts bigint;
begin
  if p_actor_id is null then
    v_reason_code := 'unauthorized_actor';
  elsif not private.user_has_admin_scope(p_actor_id, 'verification') then
    v_reason_code := 'unauthorized_actor';
  else
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_actor_id::text, 606));
    select documents.id, documents.object_path into v_document_id, v_object_path
    from public.verification_documents as documents
    join public.verification_requests as requests on requests.id = documents.request_id
    where requests.id = p_request_id and requests.status = 'pending_review';
    if v_document_id is null then
      v_reason_code := 'request_not_pending';
    else
      select pg_catalog.count(*) into v_recent_attempts
      from public.verification_document_access_events as events
      where events.actor_id = p_actor_id
        and events.event_type in ('attempt', 'denied')
        and events.created_at > pg_catalog.now() - interval '1 hour';
      if v_recent_attempts >= 20 then
        v_reason_code := 'rate_limited';
      else
        v_allowed := true;
      end if;
    end if;
  end if;
  if v_allowed then
    insert into public.verification_document_access_events (request_id, document_id, actor_id, event_type)
    values (p_request_id, v_document_id, p_actor_id, 'attempt') returning id into v_attempt_id;
  else
    insert into public.verification_document_access_events (request_id, document_id, actor_id, event_type, reason_code)
    values (p_request_id, v_document_id, p_actor_id, 'denied', v_reason_code);
  end if;
  return pg_catalog.jsonb_build_object('allowed', v_allowed, 'attempt_id', v_attempt_id,
    'document_id', v_document_id, 'object_path', v_object_path, 'reason_code', v_reason_code);
end;
$$;

create or replace function public.finish_verification_document_purge(p_document_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_request_id uuid;
  v_object_path text;
begin
  select documents.request_id, documents.object_path
  into v_request_id, v_object_path
  from public.verification_documents as documents
  where documents.id = p_document_id
  for update;
  if v_request_id is null then return false; end if;
  if exists (select 1 from storage.objects as objects
    where objects.bucket_id = 'identity-documents' and objects.name = v_object_path) then
    return false;
  end if;
  insert into public.verification_document_access_events (request_id, document_id, event_type)
  values (v_request_id, p_document_id, 'purged');
  delete from private.verification_identity_details where request_id = v_request_id;
  delete from public.verification_documents where id = p_document_id;
  update public.verification_requests
  set status = 'expired', closed_at = pg_catalog.now(), reviewed_at = pg_catalog.now()
  where id = v_request_id and status = 'pending_review';
  return true;
end;
$$;
revoke all on function public.finish_verification_document_purge(uuid) from public, anon, authenticated;
grant execute on function public.finish_verification_document_purge(uuid) to service_role;

create or replace function public.purge_old_verification_metadata()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_events_deleted bigint;
  v_reviews_deleted bigint;
  v_requests_deleted bigint;
  v_detail_events_deleted bigint;
begin
  delete from public.verification_document_access_events as events
  where events.created_at < pg_catalog.now() - interval '90 days';
  get diagnostics v_events_deleted = row_count;
  delete from private.verification_detail_access_events as events
  where events.created_at < pg_catalog.now() - interval '90 days';
  get diagnostics v_detail_events_deleted = row_count;
  delete from public.verification_reviews as reviews
  where reviews.created_at < pg_catalog.now() - interval '90 days';
  get diagnostics v_reviews_deleted = row_count;
  delete from public.verification_requests as requests
  where requests.status <> 'pending_review'
    and requests.closed_at < pg_catalog.now() - interval '90 days'
    and not exists (select 1 from public.verification_documents as documents where documents.request_id = requests.id);
  get diagnostics v_requests_deleted = row_count;
  return pg_catalog.jsonb_build_object('access_events_deleted', v_events_deleted,
    'detail_events_deleted', v_detail_events_deleted, 'reviews_deleted', v_reviews_deleted,
    'requests_deleted', v_requests_deleted);
end;
$$;

revoke all on function public.purge_old_verification_metadata() from public, anon, authenticated;
grant execute on function public.purge_old_verification_metadata() to service_role;
