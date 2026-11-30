create table private.listing_detail_view_counts (
  listing_id uuid not null references public.listings (id) on delete cascade,
  hour_utc timestamptz not null,
  request_count bigint not null default 0 check (request_count >= 0),
  primary key (listing_id, hour_utc)
);
create index listing_detail_view_counts_hour_idx
  on private.listing_detail_view_counts (hour_utc desc, listing_id);
alter table private.listing_detail_view_counts enable row level security;
revoke all on private.listing_detail_view_counts from public, anon, authenticated, service_role;

create function public.service_record_listing_detail_view(p_listing_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hour_utc timestamptz := pg_catalog.date_trunc('hour', pg_catalog.statement_timestamp() at time zone 'UTC') at time zone 'UTC';
begin
  if p_listing_id is null or not exists (
    select 1 from public.listings as listings
    where listings.id = p_listing_id and listings.status = 'active'
  ) then
    return false;
  end if;
  insert into private.listing_detail_view_counts (listing_id, hour_utc, request_count)
  values (p_listing_id, v_hour_utc, 1)
  on conflict (listing_id, hour_utc) do update
  set request_count = private.listing_detail_view_counts.request_count + 1;
  return true;
end;
$$;
revoke all on function public.service_record_listing_detail_view(uuid) from public, anon, authenticated, service_role;
grant execute on function public.service_record_listing_detail_view(uuid) to service_role;

create function public.admin_listing_conversion_summary(p_days smallint default 30)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := pg_catalog.statement_timestamp();
  v_start timestamptz;
  v_views numeric;
  v_completed numeric;
begin
  if not private.current_user_is_active_aal2_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if p_days is null or p_days not in (7, 30, 90) then
    raise exception 'Invalid reporting period' using errcode = '22023';
  end if;
  v_start := v_now - pg_catalog.make_interval(days => p_days);
  select coalesce(pg_catalog.sum(counts.request_count), 0)::numeric into v_views
  from private.listing_detail_view_counts as counts
  where counts.hour_utc >= v_start;
  select pg_catalog.count(distinct transactions.id)::numeric into v_completed
  from public.transaction_status_history as history
  join public.transactions as transactions on transactions.id = history.transaction_id
  where history.new_status = 'completed'
    and history.changed_at >= v_start
    and transactions.channel = 'internal';
  return pg_catalog.jsonb_build_object(
    'periodDays', p_days,
    'viewRequests', v_views::bigint::text,
    'completedInternal', v_completed::bigint::text,
    'rateBasisPoints', case when v_views = 0 then null else pg_catalog.floor(v_completed * 10000 / v_views)::bigint::text end,
    'generatedAt', v_now
  );
end;
$$;
revoke all on function public.admin_listing_conversion_summary(smallint) from public, anon, authenticated, service_role;
grant execute on function public.admin_listing_conversion_summary(smallint) to authenticated;
