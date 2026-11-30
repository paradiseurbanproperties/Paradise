-- Counts are based on completed internal transactions only. No environmental
-- savings are inferred until an approved factor and methodology are applied.
create function public.get_circular_impact_summary()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with eligible as materialized (
    select
      transactions.id,
      coalesce(nullif(transactions.listing_snapshot #>> '{category,name}', ''), 'Sin categoría') as category_name,
      transactions.listing_snapshot ->> 'circularity_type' as circularity_type,
      completed.changed_at as completed_at
    from public.transactions as transactions
    join lateral (
      select history.changed_at
      from public.transaction_status_history as history
      where history.transaction_id = transactions.id
        and history.new_status = 'completed'
      order by history.changed_at, history.id
      limit 1
    ) as completed on true
    where transactions.channel = 'internal'
      and transactions.status = 'completed'
  )
  select pg_catalog.jsonb_build_object(
    'generatedAt', pg_catalog.statement_timestamp(),
    'completedCircularTransactions', (select pg_catalog.count(*)::text from eligible),
    'reusedListings', (select pg_catalog.count(*)::text from eligible where circularity_type = 'reused'),
    'restoredListings', (select pg_catalog.count(*)::text from eligible where circularity_type = 'restored'),
    'byCategory', coalesce((
      select pg_catalog.jsonb_agg(
        pg_catalog.jsonb_build_object('category', category_name, 'completedCount', completed_count::text)
        order by completed_count desc, category_name
      )
      from (
        select category_name, pg_catalog.count(*) as completed_count
        from eligible
        group by category_name
        order by completed_count desc, category_name
        limit 20
      ) as category_totals
    ), '[]'::jsonb),
    'byMonth', coalesce((
      select pg_catalog.jsonb_agg(
        pg_catalog.jsonb_build_object('monthUtc', month_utc, 'completedCount', completed_count::text)
        order by month_utc
      )
      from (
        select pg_catalog.to_char(completed_at at time zone 'UTC', 'YYYY-MM') as month_utc,
          pg_catalog.count(*) as completed_count
        from eligible
        group by 1
        order by month_utc desc
        limit 12
      ) as monthly_totals
    ), '[]'::jsonb)
  );
$$;

revoke all on function public.get_circular_impact_summary() from public, anon, authenticated, service_role;
grant execute on function public.get_circular_impact_summary() to anon, authenticated;
