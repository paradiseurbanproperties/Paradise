-- Both participants need to see the same case and decision. The private table
-- remains inaccessible directly; this RPC exposes only their own transactions.
create or replace function public.get_my_transaction_disputes()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(pg_catalog.jsonb_agg(
    pg_catalog.jsonb_build_object(
      'disputeId', cases.id,
      'transactionId', cases.transaction_id,
      'reasonCode', cases.reason_code,
      'details', cases.details,
      'status', cases.status,
      'openedAt', cases.opened_at,
      'resolvedAt', cases.resolved_at,
      'resolutionCode', cases.resolution_code
    ) order by cases.opened_at desc, cases.id desc
  ), '[]'::jsonb)
  from (
    select disputes.* from private.transaction_disputes as disputes
    join public.transactions as transactions on transactions.id = disputes.transaction_id
    where (select auth.uid()) in (transactions.buyer_id, transactions.seller_id)
    order by disputes.opened_at desc, disputes.id desc
    limit 50
  ) as cases;
$$;
