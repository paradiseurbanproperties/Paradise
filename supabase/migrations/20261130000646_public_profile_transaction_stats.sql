-- Public aggregates only; private transaction rows remain participant-only.
create view public.public_profile_transaction_stats with (security_barrier = true) as
select
  buyer.username as profile_username,
  'buyer'::text as transaction_role,
  pg_catalog.count(*)::bigint as completed_transaction_count
from public.transactions as transactions
join public.profiles as buyer on buyer.id = transactions.buyer_id
where transactions.channel = 'internal'
  and transactions.status = 'completed'
  and transactions.buyer_id is not null
group by buyer.username
union all
select
  seller.username as profile_username,
  'seller'::text as transaction_role,
  pg_catalog.count(*)::bigint as completed_transaction_count
from public.transactions as transactions
join public.profiles as seller on seller.id = transactions.seller_id
where transactions.channel = 'internal'
  and transactions.status = 'completed'
group by seller.username;

revoke all on public.public_profile_transaction_stats from public, anon, authenticated, service_role;
grant select on public.public_profile_transaction_stats to anon, authenticated;
