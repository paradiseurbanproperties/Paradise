-- Identity verification is an isolated, fictitious-only demonstration flow.
-- The binary never becomes directly accessible through a client Storage policy.

update storage.buckets
set file_size_limit = 4194304,
    allowed_mime_types = array['image/jpeg']::text[]
where id = 'identity-documents';

drop policy if exists "Users read own identity documents" on storage.objects;
drop policy if exists "Users upload own identity documents" on storage.objects;

create table public.verification_requests (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'pending_review'
    check (status in ('pending_review', 'approved', 'rejected', 'resubmission_required', 'revoked', 'expired')),
  is_demo boolean not null default true check (is_demo),
  request_expires_at timestamptz not null default (pg_catalog.now() + interval '7 days'),
  reviewed_at timestamptz,
  closed_at timestamptz,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  constraint verification_requests_close_state check (
    (status = 'pending_review' and closed_at is null)
    or (status <> 'pending_review')
  )
);

create index verification_requests_user_created_idx
  on public.verification_requests (user_id, created_at desc);
create index verification_requests_queue_idx
  on public.verification_requests (created_at)
  where status = 'pending_review';
create unique index verification_requests_one_pending_per_user_idx
  on public.verification_requests (user_id)
  where status = 'pending_review';

create trigger verification_requests_set_updated_at
before update on public.verification_requests
for each row execute function private.set_updated_at();

create table public.verification_documents (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  request_id uuid not null unique references public.verification_requests (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  object_path text not null unique,
  content_type text not null check (content_type = 'image/jpeg'),
  byte_size integer not null check (byte_size between 1 and 4194304),
  retention_at timestamptz not null default (pg_catalog.now() + interval '7 days'),
  created_at timestamptz not null default pg_catalog.now(),
  constraint verification_documents_object_path_format check (
    object_path ~ ('^' || user_id::text || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$')
  )
);

create index verification_documents_retention_idx
  on public.verification_documents (retention_at);
create index verification_documents_user_idx
  on public.verification_documents (user_id, created_at desc);

create table public.verification_reviews (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  request_id uuid not null references public.verification_requests (id) on delete cascade,
  applicant_id uuid not null references auth.users (id) on delete cascade,
  reviewer_id uuid not null references auth.users (id) on delete cascade,
  decision text not null check (decision in ('approved', 'rejected', 'resubmission_required', 'revoked')),
  reason_code text not null check (reason_code in (
    'demo_fixture_reviewed', 'image_unreadable', 'missing_information', 'inconsistent_demo', 'other'
  )),
  created_at timestamptz not null default pg_catalog.now(),
  constraint verification_reviews_no_self_review check (reviewer_id <> applicant_id),
  constraint verification_reviews_unique_decision unique (request_id, reviewer_id, decision)
);

create index verification_reviews_applicant_created_idx
  on public.verification_reviews (applicant_id, created_at desc);
create index verification_reviews_request_created_idx
  on public.verification_reviews (request_id, created_at desc);

create table public.verification_document_access_events (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  attempt_id uuid references public.verification_document_access_events (id) on delete set null,
  request_id uuid references public.verification_requests (id) on delete set null,
  document_id uuid references public.verification_documents (id) on delete set null,
  actor_id uuid references auth.users (id) on delete set null,
  event_type text not null check (event_type in ('attempt', 'served', 'denied', 'failed', 'purged')),
  reason_code text check (reason_code is null or reason_code in (
    'unauthorized_actor', 'request_not_pending', 'rate_limited', 'storage_error', 'audit_error'
  )),
  byte_count integer check (byte_count is null or byte_count between 0 and 4194304),
  created_at timestamptz not null default pg_catalog.now(),
  constraint verification_document_access_attempt_shape check (
    (event_type = 'attempt' and attempt_id is null and reason_code is null)
    or (event_type in ('served', 'failed') and attempt_id is not null)
    or event_type in ('denied', 'purged')
  )
);

create index verification_document_access_actor_created_idx
  on public.verification_document_access_events (actor_id, created_at desc);
create index verification_document_access_request_created_idx
  on public.verification_document_access_events (request_id, created_at desc);
create unique index verification_document_access_one_result_per_attempt_idx
  on public.verification_document_access_events (attempt_id)
  where event_type in ('served', 'failed');
create index verification_document_access_retention_idx
  on public.verification_document_access_events (created_at)
  where event_type <> 'purged';

alter table public.verification_requests enable row level security;
alter table public.verification_documents enable row level security;
alter table public.verification_reviews enable row level security;
alter table public.verification_document_access_events enable row level security;

create policy "Users read their verification requests"
on public.verification_requests for select to authenticated
using (user_id = (select auth.uid()));

create policy "AAL2 administrators read the verification queue"
on public.verification_requests for select to authenticated
using (
  (select auth.jwt() ->> 'aal') = 'aal2'
  and exists (
    select 1 from public.user_roles as roles
    where roles.user_id = (select auth.uid()) and roles.role = 'admin'
  )
);

create policy "Users read their verification document metadata"
on public.verification_documents for select to authenticated
using (user_id = (select auth.uid()));

create policy "Users read their verification review history"
on public.verification_reviews for select to authenticated
using (applicant_id = (select auth.uid()));

create policy "AAL2 administrators read verification decisions"
on public.verification_reviews for select to authenticated
using (
  (select auth.jwt() ->> 'aal') = 'aal2'
  and exists (
    select 1 from public.user_roles as roles
    where roles.user_id = (select auth.uid()) and roles.role = 'admin'
  )
);

revoke all on table public.verification_requests from public, anon, authenticated, service_role;
revoke all on table public.verification_documents from public, anon, authenticated, service_role;
revoke all on table public.verification_reviews from public, anon, authenticated, service_role;
revoke all on table public.verification_document_access_events from public, anon, authenticated, service_role;

grant select on table public.verification_requests to authenticated;
grant select on table public.verification_documents to authenticated;
grant select on table public.verification_reviews to authenticated;
grant all on table public.verification_requests to service_role;
grant all on table public.verification_documents to service_role;
grant all on table public.verification_reviews to service_role;
grant all on table public.verification_document_access_events to service_role;

create or replace function public.submit_identity_verification(p_object_path text, p_byte_size integer)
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
  from auth.users as users
  where users.id = v_user_id;
  if v_email_confirmed_at is null then
    raise exception using errcode = '42501', message = 'confirmed email required';
  end if;

  if p_byte_size is null or p_byte_size < 1 or p_byte_size > 4194304
    or p_object_path is null
    or p_object_path !~ ('^' || v_user_id::text || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$') then
    raise exception using errcode = '22023', message = 'invalid verification document';
  end if;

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
  values (v_user_id, 'pending_review', true)
  returning id into v_request_id;

  insert into public.verification_documents (
    request_id, user_id, object_path, content_type, byte_size
  ) values (
    v_request_id, v_user_id, p_object_path, 'image/jpeg', p_byte_size
  );

  return v_request_id;
end;
$$;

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
  v_review_id uuid;
begin
  if v_reviewer_id is null
    or (select auth.jwt() ->> 'aal') is distinct from 'aal2'
    or not exists (
      select 1 from public.user_roles as roles
      where roles.user_id = v_reviewer_id and roles.role = 'admin'
    ) then
    raise exception using errcode = '42501', message = 'administrator with aal2 required';
  end if;

  if p_decision is null or p_reason_code is null
    or p_decision not in ('approved', 'rejected', 'resubmission_required', 'revoked')
    or p_reason_code not in (
      'demo_fixture_reviewed', 'image_unreadable', 'missing_information', 'inconsistent_demo', 'other'
    ) then
    raise exception using errcode = '22023', message = 'invalid review decision';
  end if;

  select requests.user_id, requests.status
  into v_applicant_id, v_current_status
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

  insert into public.verification_reviews (
    request_id, applicant_id, reviewer_id, decision, reason_code
  ) values (
    p_request_id, v_applicant_id, v_reviewer_id, p_decision, p_reason_code
  ) returning id into v_review_id;

  update public.verification_requests
  set status = p_decision,
      reviewed_at = pg_catalog.now(),
      closed_at = pg_catalog.now()
  where id = p_request_id;

  update public.verification_documents
  set retention_at = pg_catalog.now()
  where request_id = p_request_id;

  return v_review_id;
end;
$$;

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
    return pg_catalog.jsonb_build_object(
      'allowed', false,
      'attempt_id', null,
      'object_path', null,
      'document_id', null,
      'reason_code', 'unauthorized_actor'
    );
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_actor_id::text, 606));

  if not exists (
    select 1 from public.user_roles as roles
    where roles.user_id = p_actor_id and roles.role = 'admin'
  ) then
    v_reason_code := 'unauthorized_actor';
  else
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
    insert into public.verification_document_access_events (
      request_id, document_id, actor_id, event_type
    ) values (
      p_request_id, v_document_id, p_actor_id, 'attempt'
    ) returning id into v_attempt_id;
  else
    insert into public.verification_document_access_events (
      request_id, document_id, actor_id, event_type, reason_code
    ) values (
      p_request_id, v_document_id, p_actor_id, 'denied', v_reason_code
    );
  end if;

  return pg_catalog.jsonb_build_object(
    'allowed', v_allowed,
    'attempt_id', v_attempt_id,
    'document_id', v_document_id,
    'object_path', v_object_path,
    'reason_code', v_reason_code
  );
end;
$$;

create or replace function public.finish_verification_document_access(
  p_attempt_id uuid,
  p_event_type text,
  p_byte_count integer
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_attempt public.verification_document_access_events%rowtype;
begin
  if p_event_type not in ('served', 'failed')
    or p_byte_count is null or p_byte_count < 0 or p_byte_count > 4194304 then
    raise exception using errcode = '22023', message = 'invalid access result';
  end if;

  select events.* into v_attempt
  from public.verification_document_access_events as events
  where events.id = p_attempt_id and events.event_type = 'attempt';
  if v_attempt.id is null then
    raise exception using errcode = 'P0002', message = 'access attempt not found';
  end if;

  insert into public.verification_document_access_events (
    attempt_id, request_id, document_id, actor_id, event_type,
    reason_code, byte_count
  ) values (
    p_attempt_id, v_attempt.request_id, v_attempt.document_id, v_attempt.actor_id,
    p_event_type,
    case when p_event_type = 'failed' then 'storage_error' else null end,
    case when p_event_type = 'served' then p_byte_count else 0 end
  );

  return true;
end;
$$;

create or replace function public.list_expired_verification_documents()
returns table (document_id uuid, request_id uuid, object_path text)
language sql
security definer
set search_path = ''
as $$
  select documents.id, documents.request_id, documents.object_path
  from public.verification_documents as documents
  where documents.retention_at <= pg_catalog.now()
  order by documents.retention_at
  limit 100
$$;

create or replace function public.finish_verification_document_purge(p_document_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_request_id uuid;
begin
  select documents.request_id into v_request_id
  from public.verification_documents as documents
  where documents.id = p_document_id
  for update;
  if v_request_id is null then
    return false;
  end if;

  insert into public.verification_document_access_events (
    request_id, document_id, event_type
  ) values (
    v_request_id, p_document_id, 'purged'
  );

  delete from public.verification_documents where id = p_document_id;
  update public.verification_requests
  set status = 'expired', closed_at = pg_catalog.now(), reviewed_at = pg_catalog.now()
  where id = v_request_id and status = 'pending_review';

  return true;
end;
$$;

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
begin
  delete from public.verification_document_access_events as events
  where events.created_at < pg_catalog.now() - interval '90 days';
  get diagnostics v_events_deleted = row_count;

  delete from public.verification_reviews as reviews
  where reviews.created_at < pg_catalog.now() - interval '90 days';
  get diagnostics v_reviews_deleted = row_count;

  delete from public.verification_requests as requests
  where requests.status <> 'pending_review'
    and requests.closed_at < pg_catalog.now() - interval '90 days'
    and not exists (
      select 1 from public.verification_documents as documents
      where documents.request_id = requests.id
    );
  get diagnostics v_requests_deleted = row_count;

  return pg_catalog.jsonb_build_object(
    'access_events_deleted', v_events_deleted,
    'reviews_deleted', v_reviews_deleted,
    'requests_deleted', v_requests_deleted
  );
end;
$$;

revoke all on function public.submit_identity_verification(text, integer) from public, anon, authenticated, service_role;
grant execute on function public.submit_identity_verification(text, integer) to authenticated;
revoke all on function public.review_identity_verification(uuid, text, text) from public, anon, authenticated, service_role;
grant execute on function public.review_identity_verification(uuid, text, text) to authenticated;
revoke all on function public.begin_verification_document_access(uuid, uuid) from public, anon, authenticated;
grant execute on function public.begin_verification_document_access(uuid, uuid) to service_role;
revoke all on function public.finish_verification_document_access(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.finish_verification_document_access(uuid, text, integer) to service_role;
revoke all on function public.list_expired_verification_documents() from public, anon, authenticated;
grant execute on function public.list_expired_verification_documents() to service_role;
revoke all on function public.finish_verification_document_purge(uuid) from public, anon, authenticated;
grant execute on function public.finish_verification_document_purge(uuid) to service_role;
revoke all on function public.purge_old_verification_metadata() from public, anon, authenticated;
grant execute on function public.purge_old_verification_metadata() to service_role;
