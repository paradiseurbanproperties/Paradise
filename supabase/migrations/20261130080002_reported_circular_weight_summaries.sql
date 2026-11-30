-- Self-reported item weight is not a claim of avoided waste or emissions.
create or replace function public.get_circular_impact_summary()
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
      (transactions.listing_snapshot ->> 'weight_grams')::bigint as weight_grams,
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
    'reportedWeightItems', (select pg_catalog.count(*)::text from eligible where weight_grams > 0),
    'reportedWeightGrams', (select pg_catalog.sum(weight_grams)::text from eligible where weight_grams > 0),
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


create or replace function public.get_my_circular_impact_summary()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_result jsonb;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  with eligible as materialized (
    select transactions.buyer_id, transactions.seller_id,
      transactions.listing_snapshot ->> 'circularity_type' as circularity_type,
      (transactions.listing_snapshot ->> 'weight_grams')::bigint as weight_grams
    from public.transactions as transactions
    where transactions.channel = 'internal'
      and transactions.status = 'completed'
      and (transactions.buyer_id = v_user_id or transactions.seller_id = v_user_id)
      and exists (
        select 1 from public.transaction_status_history as history
        where history.transaction_id = transactions.id
          and history.new_status = 'completed'
      )
  )
  select pg_catalog.jsonb_build_object(
    'completedPurchases', pg_catalog.count(*) filter (where buyer_id = v_user_id)::text,
    'completedSales', pg_catalog.count(*) filter (where seller_id = v_user_id)::text,
    'reusedTransactions', pg_catalog.count(*) filter (where circularity_type = 'reused')::text,
    'restoredTransactions', pg_catalog.count(*) filter (where circularity_type = 'restored')::text,
    'reportedWeightItems', pg_catalog.count(*) filter (where weight_grams > 0)::text,
    'reportedWeightGrams', pg_catalog.sum(weight_grams) filter (where weight_grams > 0)::text
  ) into v_result
  from eligible;

  return v_result;
end;
$$;
