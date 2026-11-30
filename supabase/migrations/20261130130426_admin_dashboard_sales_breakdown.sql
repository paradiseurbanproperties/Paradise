-- Adds period totals and immutable-snapshot category breakdown to admin summary.
create or replace function public.admin_dashboard_summary(p_days smallint default 30)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_today_utc date := (pg_catalog.statement_timestamp() at time zone 'UTC')::date;
begin
  if not private.current_user_is_active_aal2_admin() then
    raise exception using errcode = '42501', message = 'administrator access required';
  end if;

  if p_days is null or p_days < 7 or p_days > 90 then
    raise exception using errcode = '22023', message = 'dashboard period out of range';
  end if;

  return pg_catalog.jsonb_build_object(
    'periodDays', p_days,
    'generatedAt', pg_catalog.statement_timestamp(),
    'users', pg_catalog.jsonb_build_object(
      'total', (select pg_catalog.count(*)::text from public.profiles),
      'active', (select pg_catalog.count(*)::text from private.account_controls where account_status = 'active'),
      'suspended', (select pg_catalog.count(*)::text from private.account_controls where account_status = 'suspended'),
      'restricted', (select pg_catalog.count(*)::text from private.account_controls where account_status = 'restricted'),
      'closed', (select pg_catalog.count(*)::text from private.account_controls where account_status = 'closed'),
      'verified', (
        select pg_catalog.count(*)::text
        from (
          select distinct on (requests.user_id) requests.user_id, requests.status
          from public.verification_requests as requests
          order by requests.user_id, requests.created_at desc, requests.id desc
        ) as latest
        where latest.status = 'approved'
      ),
      'verificationPending', (
        select pg_catalog.count(*)::text
        from public.verification_requests as requests
        where requests.status = 'pending_review'
      )
    ),
    'listings', pg_catalog.jsonb_build_object(
      'total', (select pg_catalog.count(*)::text from public.listings),
      'active', (select pg_catalog.count(*)::text from public.listings where status = 'active'),
      'pendingReview', (select pg_catalog.count(*)::text from public.listings where status = 'pending_review'),
      'reserved', (select pg_catalog.count(*)::text from public.listings where status = 'reserved'),
      'sold', (select pg_catalog.count(*)::text from public.listings where status = 'sold'),
      'paused', (select pg_catalog.count(*)::text from public.listings where status = 'paused')
    ),
    'sales', pg_catalog.jsonb_build_object(
      'completedInternal', (select pg_catalog.count(*)::text from public.transactions where channel = 'internal' and status = 'completed'),
      'completedInternalGrossMxnMinor', (
        select coalesce(pg_catalog.sum(transactions.price_mxn_minor), 0)::text
        from public.transactions as transactions
        where transactions.channel = 'internal' and transactions.status = 'completed'
      ),
      'closedExternal', (select pg_catalog.count(*)::text from public.transactions where channel = 'external' and status = 'externally_closed'),
      'periodCompletedInternal', (
        select pg_catalog.count(*)::text
        from public.transactions as transactions
        where transactions.channel = 'internal' and transactions.status = 'completed'
          and exists (
            select 1 from public.transaction_status_history as history
            where history.transaction_id = transactions.id and history.new_status = 'completed'
              and history.changed_at >= ((v_today_utc - (p_days - 1)) at time zone 'UTC')
              and history.changed_at < ((v_today_utc + 1) at time zone 'UTC')
          )
      ),
      'periodGrossMxnMinor', (
        select coalesce(pg_catalog.sum(transactions.price_mxn_minor), 0)::text
        from public.transactions as transactions
        where transactions.channel = 'internal' and transactions.status = 'completed'
          and exists (
            select 1 from public.transaction_status_history as history
            where history.transaction_id = transactions.id and history.new_status = 'completed'
              and history.changed_at >= ((v_today_utc - (p_days - 1)) at time zone 'UTC')
              and history.changed_at < ((v_today_utc + 1) at time zone 'UTC')
          )
      ),
      'periodByCategory', (
        select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
          'category', grouped.category_name,
          'completedCount', grouped.completed_count::text,
          'grossMxnMinor', grouped.gross_mxn_minor::text
        ) order by grouped.completed_count desc, grouped.category_name), '[]'::jsonb)
        from (
          select coalesce(nullif(transactions.listing_snapshot #>> '{category,name}', ''), 'Sin categoría') as category_name,
            pg_catalog.count(*) as completed_count,
            pg_catalog.sum(transactions.price_mxn_minor) as gross_mxn_minor
          from public.transactions as transactions
          where transactions.channel = 'internal' and transactions.status = 'completed'
            and exists (
              select 1 from public.transaction_status_history as history
              where history.transaction_id = transactions.id and history.new_status = 'completed'
                and history.changed_at >= ((v_today_utc - (p_days - 1)) at time zone 'UTC')
                and history.changed_at < ((v_today_utc + 1) at time zone 'UTC')
            )
          group by 1
          order by pg_catalog.count(*) desc, category_name
          limit 20
        ) as grouped
      )
    ),
    'simulatedFinance', pg_catalog.jsonb_build_object(
      'paymentSucceededCount', (select pg_catalog.count(*)::text from public.payments where status = 'succeeded' and mode = 'simulated'),
      'paymentRefundedCount', (select pg_catalog.count(*)::text from public.payments where status = 'refunded' and mode = 'simulated'),
      'commissionPendingMxnMinor', (
        select coalesce(pg_catalog.sum(commissions.commission_amount_mxn_minor), 0)::text
        from public.commissions as commissions where commissions.status = 'pending'
      ),
      'commissionGeneratedMxnMinor', (
        select coalesce(pg_catalog.sum(commissions.commission_amount_mxn_minor), 0)::text
        from public.commissions as commissions where commissions.status = 'simulated'
      ),
      'commissionReversedMxnMinor', (
        select coalesce(pg_catalog.sum(commissions.commission_amount_mxn_minor), 0)::text
        from public.commissions as commissions where commissions.status = 'reversed'
      ),
      'currentCommissionRateBps', (
        select rules.rate_bps
        from public.commission_rules as rules
        order by rules.effective_from desc, rules.id desc
        limit 1
      ),
      'realCollectionConfigured', false
    ),
    'reports', pg_catalog.jsonb_build_object(
      'openListings', (select pg_catalog.count(*)::text from public.listing_reports where status = 'open'),
      'openReviews', (select pg_catalog.count(*)::text from public.review_reports where status = 'open')
    ),
    'dailySales', (
      select coalesce(
        pg_catalog.jsonb_agg(
          pg_catalog.jsonb_build_object(
            'date', pg_catalog.to_char(days.day, 'YYYY-MM-DD'),
            'completedCount', coalesce(sales.completed_count, 0)::text,
            'grossMxnMinor', coalesce(sales.gross_mxn_minor, 0)::text
          ) order by days.day
        ),
        '[]'::jsonb
      )
      from pg_catalog.generate_series(
        v_today_utc - (p_days - 1), v_today_utc, interval '1 day'
      ) as days(day)
      left join lateral (
        select
          pg_catalog.count(*) as completed_count,
          pg_catalog.sum(transactions.price_mxn_minor) as gross_mxn_minor
        from public.transaction_status_history as history
        join public.transactions as transactions on transactions.id = history.transaction_id
        where history.new_status = 'completed'
          and transactions.channel = 'internal'
          and history.changed_at >= (days.day at time zone 'UTC')
          and history.changed_at < ((days.day + interval '1 day') at time zone 'UTC')
      ) as sales on true
    ),
    'popularCategories', (
      select coalesce(
        pg_catalog.jsonb_agg(
          pg_catalog.jsonb_build_object(
            'name', popular.name,
            'activeListings', popular.active_listings::text
          ) order by popular.active_listings desc, popular.name
        ),
        '[]'::jsonb
      )
      from (
        select categories.name, pg_catalog.count(listings.id) as active_listings
        from public.categories as categories
        left join public.listings as listings
          on listings.category_id = categories.id and listings.status = 'active'
        where categories.is_active
        group by categories.id, categories.name
        order by pg_catalog.count(listings.id) desc, categories.name
        limit 8
      ) as popular
    ),
    'conversionRateAvailable', false
  );
end;
$$;
