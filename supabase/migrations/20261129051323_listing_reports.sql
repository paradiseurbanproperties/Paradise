-- Fase 07: reportes privados de publicaciones activas y resolución admin+AAL2.

alter table public.listing_status_history
  drop constraint listing_status_history_reason_code_check;

alter table public.listing_status_history
  add constraint listing_status_history_reason_code_check
  check (reason_code in (
    'created', 'submitted_for_review', 'seller_paused', 'seller_archived',
    'moderation_approved', 'prohibited_item', 'incomplete_listing', 'image_policy',
    'other', 'report_confirmed', 'internal_transition'
  ));

create table public.listing_reports (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  listing_id uuid references public.listings (id) on delete set null,
  listing_seller_id uuid references auth.users (id) on delete set null,
  listing_title_snapshot text not null,
  reporter_id uuid references auth.users (id) on delete set null,
  reason_code text not null check (reason_code in (
    'prohibited_item', 'counterfeit', 'misleading_listing', 'unsafe_item', 'other'
  )),
  details text not null default '',
  status text not null default 'open'
    check (status in ('open', 'action_taken', 'dismissed')),
  resolution_code text check (resolution_code is null or resolution_code in (
    'listing_removed', 'no_violation', 'already_unavailable'
  )),
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  constraint listing_reports_title_snapshot_length check (
    pg_catalog.char_length(pg_catalog.btrim(listing_title_snapshot)) between 3 and 100
  ),
  constraint listing_reports_details_length check (pg_catalog.char_length(details) <= 1200),
  constraint listing_reports_other_details check (
    reason_code <> 'other' or pg_catalog.char_length(pg_catalog.btrim(details)) >= 20
  ),
  constraint listing_reports_resolution_status check (
    (status = 'open' and resolution_code is null and reviewed_by is null and reviewed_at is null)
    or (status = 'action_taken' and resolution_code = 'listing_removed' and reviewed_at is not null)
    or (status = 'dismissed' and resolution_code in ('no_violation', 'already_unavailable') and reviewed_at is not null)
  )
);

create index listing_reports_listing_created_idx
  on public.listing_reports (listing_id, created_at desc);
create index listing_reports_reporter_created_idx
  on public.listing_reports (reporter_id, created_at desc)
  where reporter_id is not null;
create index listing_reports_open_queue_idx
  on public.listing_reports (created_at, id)
  where status = 'open';
create unique index listing_reports_one_open_per_reporter_listing_idx
  on public.listing_reports (listing_id, reporter_id)
  where status = 'open' and listing_id is not null and reporter_id is not null;

create table public.listing_report_events (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  report_id uuid not null references public.listing_reports (id) on delete cascade,
  actor_id uuid references auth.users (id) on delete set null,
  event_type text not null check (event_type in ('submitted', 'listing_removed', 'dismissed')),
  previous_status text check (previous_status is null or previous_status in ('open', 'action_taken', 'dismissed')),
  new_status text not null check (new_status in ('open', 'action_taken', 'dismissed')),
  resolution_code text check (resolution_code is null or resolution_code in (
    'listing_removed', 'no_violation', 'already_unavailable'
  )),
  created_at timestamptz not null default pg_catalog.now(),
  constraint listing_report_events_shape check (
    (event_type = 'submitted' and previous_status is null and new_status = 'open' and resolution_code is null)
    or (event_type = 'listing_removed' and previous_status = 'open' and new_status = 'action_taken' and resolution_code = 'listing_removed')
    or (event_type = 'dismissed' and previous_status = 'open' and new_status = 'dismissed' and resolution_code in ('no_violation', 'already_unavailable'))
  )
);

create index listing_report_events_report_created_idx
  on public.listing_report_events (report_id, created_at, id);

create trigger listing_reports_set_updated_at
before update on public.listing_reports
for each row execute function private.set_updated_at();

alter table public.listing_reports enable row level security;
alter table public.listing_report_events enable row level security;

create policy "Reporters read their own listing reports"
on public.listing_reports for select to authenticated
using (reporter_id = (select auth.uid()));

create policy "AAL2 moderators read reports for other sellers"
on public.listing_reports for select to authenticated
using (
  (select auth.jwt() ->> 'aal') = 'aal2'
  and exists (
    select 1 from public.user_roles as roles
    where roles.user_id = (select auth.uid()) and roles.role = 'admin'
  )
  and listing_seller_id is distinct from (select auth.uid())
);

create policy "AAL2 moderators read listings with open reports"
on public.listings for select to authenticated
using (
  (select auth.jwt() ->> 'aal') = 'aal2'
  and exists (
    select 1 from public.user_roles as roles
    where roles.user_id = (select auth.uid()) and roles.role = 'admin'
  )
  and seller_id is distinct from (select auth.uid())
  and exists (
    select 1 from public.listing_reports as reports
    where reports.listing_id = listings.id
      and reports.status = 'open'
      and reports.listing_seller_id is distinct from (select auth.uid())
  )
);

create policy "AAL2 moderators read images for open reports"
on public.listing_images for select to authenticated
using (
  (select auth.jwt() ->> 'aal') = 'aal2'
  and exists (
    select 1 from public.user_roles as roles
    where roles.user_id = (select auth.uid()) and roles.role = 'admin'
  )
  and exists (
    select 1 from public.listing_reports as reports
    where reports.listing_id = listing_images.listing_id
      and reports.status = 'open'
      and reports.listing_seller_id is distinct from (select auth.uid())
  )
);

create policy "AAL2 moderators read listing report events"
on public.listing_report_events for select to authenticated
using (
  (select auth.jwt() ->> 'aal') = 'aal2'
  and exists (
    select 1 from public.user_roles as roles
    where roles.user_id = (select auth.uid()) and roles.role = 'admin'
  )
  and exists (
    select 1 from public.listing_reports as reports
    where reports.id = listing_report_events.report_id
      and reports.listing_seller_id is distinct from (select auth.uid())
  )
);

create policy "AAL2 moderators read Storage objects for open reports"
on storage.objects for select to authenticated
using (
  bucket_id = 'listing-images'
  and (select auth.jwt() ->> 'aal') = 'aal2'
  and exists (
    select 1 from public.user_roles as roles
    where roles.user_id = (select auth.uid()) and roles.role = 'admin'
  )
  and exists (
    select 1
    from public.listing_images as images
    join public.listing_reports as reports on reports.listing_id = images.listing_id
    where images.storage_path = objects.name
      and reports.status = 'open'
      and reports.listing_seller_id is distinct from (select auth.uid())
  )
);

revoke all on table public.listing_reports from public, anon, authenticated, service_role;
revoke all on table public.listing_report_events from public, anon, authenticated, service_role;
grant select on table public.listing_reports to authenticated;
grant select on table public.listing_report_events to authenticated;
grant all on table public.listing_reports to service_role;
grant all on table public.listing_report_events to service_role;

create function public.submit_listing_report(
  p_listing_id uuid,
  p_reason_code text,
  p_details text default ''
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reporter_id uuid := auth.uid();
  v_listing public.listings%rowtype;
  v_account_status text;
  v_details text := pg_catalog.btrim(coalesce(p_details, ''));
  v_report_id uuid;
begin
  if v_reporter_id is null then
    raise exception using errcode = '28000', message = 'authentication required';
  end if;
  if p_reason_code is null or p_reason_code not in (
    'prohibited_item', 'counterfeit', 'misleading_listing', 'unsafe_item', 'other'
  ) or pg_catalog.char_length(v_details) > 1200
    or (p_reason_code = 'other' and pg_catalog.char_length(v_details) < 20)
  then
    raise exception using errcode = '22023', message = 'invalid report details';
  end if;

  select controls.account_status into v_account_status
  from private.account_controls as controls
  where controls.user_id = v_reporter_id;
  if not found or v_account_status <> 'active' then
    raise exception using errcode = '42501', message = 'active account required';
  end if;

  select listings.* into v_listing
  from public.listings as listings
  where listings.id = p_listing_id and listings.status = 'active'
  for share;
  if not found or v_listing.seller_id = v_reporter_id then
    raise exception using errcode = '42501', message = 'reportable listing unavailable';
  end if;

  insert into public.listing_reports (
    listing_id, listing_seller_id, listing_title_snapshot, reporter_id, reason_code, details
  ) values (
    v_listing.id, v_listing.seller_id, v_listing.title, v_reporter_id, p_reason_code, v_details
  ) returning id into v_report_id;

  insert into public.listing_report_events (
    report_id, actor_id, event_type, new_status
  ) values (
    v_report_id, v_reporter_id, 'submitted', 'open'
  );

  return v_report_id;
end;
$$;

create function public.review_listing_report(
  p_report_id uuid,
  p_resolution_code text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reviewer_id uuid := auth.uid();
  v_is_admin boolean;
  v_report public.listing_reports%rowtype;
  v_listing public.listings%rowtype;
  v_new_status text;
begin
  if v_reviewer_id is null then
    raise exception using errcode = '28000', message = 'authentication required';
  end if;
  select exists (
    select 1 from public.user_roles as roles
    where roles.user_id = v_reviewer_id and roles.role = 'admin'
  ) and (select auth.jwt() ->> 'aal') = 'aal2'
  into v_is_admin;
  if not v_is_admin then
    raise exception using errcode = '42501', message = 'administrator AAL2 required';
  end if;
  if p_resolution_code is null or p_resolution_code not in (
    'listing_removed', 'no_violation', 'already_unavailable'
  ) then
    raise exception using errcode = '22023', message = 'invalid report resolution';
  end if;

  select reports.* into v_report
  from public.listing_reports as reports
  where reports.id = p_report_id
  for update;
  if not found or v_report.status <> 'open' then
    raise exception using errcode = '42501', message = 'open report unavailable';
  end if;
  if v_report.reporter_id = v_reviewer_id or v_report.listing_seller_id = v_reviewer_id then
    raise exception using errcode = '42501', message = 'conflicted moderator';
  end if;

  if v_report.listing_id is not null then
    select listings.* into v_listing
    from public.listings as listings
    where listings.id = v_report.listing_id
    for update;
  end if;

  if p_resolution_code = 'listing_removed' then
    if v_report.listing_id is null or not found or v_listing.status <> 'active'
      or v_listing.seller_id = v_reviewer_id
    then
      raise exception using errcode = '22023', message = 'listing must be active to remove';
    end if;
    perform pg_catalog.set_config('app.listing_status_reason', 'report_confirmed', true);
    update public.listings set status = 'rejected' where id = v_listing.id;
    v_new_status := 'action_taken';
  elsif p_resolution_code = 'already_unavailable' then
    if v_report.listing_id is not null and found and v_listing.status = 'active' then
      raise exception using errcode = '22023', message = 'listing is still active';
    end if;
    v_new_status := 'dismissed';
  else
    v_new_status := 'dismissed';
  end if;

  update public.listing_reports
  set status = v_new_status,
      resolution_code = p_resolution_code,
      reviewed_by = v_reviewer_id,
      reviewed_at = pg_catalog.clock_timestamp()
  where id = v_report.id;

  insert into public.listing_report_events (
    report_id, actor_id, event_type, previous_status, new_status, resolution_code
  ) values (
    v_report.id,
    v_reviewer_id,
    case when v_new_status = 'action_taken' then 'listing_removed' else 'dismissed' end,
    'open',
    v_new_status,
    p_resolution_code
  );

  return v_new_status;
end;
$$;

revoke all on function public.submit_listing_report(uuid, text, text) from public, anon, authenticated, service_role;
revoke all on function public.review_listing_report(uuid, text) from public, anon, authenticated, service_role;
grant execute on function public.submit_listing_report(uuid, text, text) to authenticated;
grant execute on function public.review_listing_report(uuid, text) to authenticated;
