-- Personal counts reflect participation in completed internal transactions.
-- One transaction contributes once to a buyer and once to a seller; the public
-- collective total remains one transaction. Scientific savings need approved factors.
create function public.get_my_circular_impact_summary()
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
      transactions.listing_snapshot ->> 'circularity_type' as circularity_type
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
    'restoredTransactions', pg_catalog.count(*) filter (where circularity_type = 'restored')::text
  ) into v_result
  from eligible;

  return v_result;
end;
$$;

revoke all on function public.get_my_circular_impact_summary() from public, anon, authenticated, service_role;
grant execute on function public.get_my_circular_impact_summary() to authenticated;
