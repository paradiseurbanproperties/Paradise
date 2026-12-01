-- Wallet totals can aggregate many completed sales. Keep them as exact decimal
-- strings at the API boundary instead of limiting totals to one transaction's range.

alter table private.seller_wallet_accounts
  drop constraint seller_wallet_accounts_available_mxn_minor_check,
  drop constraint seller_wallet_accounts_pending_transfer_mxn_minor_check;

alter table private.seller_wallet_accounts
  alter column available_mxn_minor type numeric(24, 0)
    using available_mxn_minor::numeric(24, 0),
  alter column pending_transfer_mxn_minor type numeric(24, 0)
    using pending_transfer_mxn_minor::numeric(24, 0);

alter table private.seller_wallet_accounts
  add constraint seller_wallet_accounts_available_mxn_minor_check
    check (available_mxn_minor between 0 and 999999999999999999999999),
  add constraint seller_wallet_accounts_pending_transfer_mxn_minor_check
    check (pending_transfer_mxn_minor between 0 and 999999999999999999999999);

create or replace function public.get_my_seller_wallet()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_actor_id uuid := (select auth.uid());
  v_wallet private.seller_wallet_accounts%rowtype;
begin
  if v_actor_id is null then
    raise exception using errcode = '28000', message = 'authentication required';
  end if;

  select accounts.* into v_wallet
  from private.seller_wallet_accounts as accounts
  where accounts.seller_id = v_actor_id;

  return pg_catalog.jsonb_build_object(
    'availableMxnMinor', coalesce(v_wallet.available_mxn_minor, 0)::text,
    'pendingTransferMxnMinor', coalesce(v_wallet.pending_transfer_mxn_minor, 0)::text,
    'entries', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'id', page.id,
        'entryType', page.entry_type,
        'direction', page.direction,
        'amountMxnMinor', page.amount_mxn_minor,
        'createdAt', page.created_at,
        'itemTitle', page.item_title
      ) order by page.created_at desc, page.id desc)
      from (
        select entries.id, entries.entry_type, entries.direction, entries.amount_mxn_minor,
          entries.created_at,
          coalesce(nullif(transactions.listing_snapshot ->> 'title', ''), 'Movimiento de cartera') as item_title
        from private.seller_wallet_entries as entries
        left join public.transactions as transactions on transactions.id = entries.transaction_id
        where entries.seller_id = v_actor_id
        order by entries.created_at desc, entries.id desc
        limit 50
      ) as page
    ), '[]'::jsonb),
    'requests', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'id', page.id,
        'amountMxnMinor', page.amount_mxn_minor,
        'status', page.status,
        'createdAt', page.created_at,
        'resolvedAt', page.resolved_at
      ) order by page.created_at desc, page.id desc)
      from (
        select requests.id, requests.amount_mxn_minor, requests.status,
          requests.created_at, requests.resolved_at
        from private.seller_wallet_transfer_requests as requests
        where requests.seller_id = v_actor_id
        order by requests.created_at desc, requests.id desc
        limit 25
      ) as page
    ), '[]'::jsonb)
  );
end;
$$;
