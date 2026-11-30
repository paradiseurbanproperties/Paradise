-- Keep category and seller breakdowns aligned with their completed internal-sales labels.
create or replace function public.admin_finance_report(
  p_from_utc timestamptz,
  p_to_exclusive_utc timestamptz,
  p_status text default null,
  p_channel text default null,
  p_category_id uuid default null,
  p_query text default null,
  p_limit smallint default 25,
  p_offset integer default 0
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_query text := pg_catalog.lower(pg_catalog.btrim(coalesce(p_query, '')));
  v_pattern text;
begin
  if not private.current_user_is_active_aal2_admin() then
    raise exception using errcode = '42501', message = 'full administrator access required';
  end if;
  if p_from_utc is null or p_to_exclusive_utc is null
    or p_to_exclusive_utc <= p_from_utc
    or p_to_exclusive_utc - p_from_utc > interval '366 days'
    or p_to_exclusive_utc > pg_catalog.statement_timestamp() + interval '36 hours'
  then
    raise exception using errcode = '22023', message = 'finance report date range out of bounds';
  end if;
  if p_status is not null and p_status not in (
    'pending_payment', 'paid', 'awaiting_delivery', 'delivered', 'completed',
    'cancelled', 'refunded', 'externally_closed'
  ) then
    raise exception using errcode = '22023', message = 'invalid finance status filter';
  end if;
  if p_channel is not null and p_channel not in ('internal', 'external') then
    raise exception using errcode = '22023', message = 'invalid finance channel filter';
  end if;
  if p_limit is null or p_limit < 1 or p_limit > 5000
    or p_offset is null or p_offset < 0 or p_offset > 5000
  then
    raise exception using errcode = '22023', message = 'finance report page out of range';
  end if;
  if pg_catalog.char_length(v_query) = 1 or pg_catalog.char_length(v_query) > 64 then
    raise exception using errcode = '22023', message = 'finance search length out of range';
  end if;

  v_pattern := pg_catalog.replace(
    pg_catalog.replace(pg_catalog.replace(v_query, '!', '!!'), '%', '!%'), '_', '!_'
  ) || '%';

  return (
    with filtered as materialized (
      select
        transactions.id,
        transactions.created_at,
        transactions.channel,
        transactions.status,
        transactions.price_mxn_minor,
        transactions.currency,
        coalesce(nullif(transactions.listing_snapshot ->> 'title', ''), 'Artículo sin título') as listing_title,
        coalesce(nullif(transactions.listing_snapshot #>> '{category,name}', ''), 'Sin categoría') as category_name,
        nullif(transactions.listing_snapshot #>> '{category,id}', '') as category_id_text,
        seller.username as seller_username,
        buyer.username as buyer_username,
        commissions.rate_bps as commission_rate_bps,
        commissions.commission_amount_mxn_minor as commission_amount_mxn_minor,
        commissions.seller_net_mxn_minor as seller_net_mxn_minor,
        commissions.status as commission_status,
        latest_payment.status as payment_status,
        latest_payment.mode as payment_mode,
        refunds.amount_mxn_minor as refund_amount_mxn_minor,
        coalesce(ledger.commission_net_minor, 0)::text as commission_posted_net_minor,
        coalesce(ledger.seller_net_posted_minor, 0)::text as seller_net_posted_minor
      from public.transactions as transactions
      join public.profiles as seller on seller.id = transactions.seller_id
      left join public.profiles as buyer on buyer.id = transactions.buyer_id
      left join public.commissions as commissions on commissions.transaction_id = transactions.id
      left join lateral (
        select payments.id, payments.status, payments.mode
        from public.payments as payments
        where payments.transaction_id = transactions.id
        order by payments.created_at desc, payments.id desc
        limit 1
      ) as latest_payment on true
      left join public.refunds as refunds on refunds.payment_id = latest_payment.id
      left join lateral (
        select
          pg_catalog.sum(case
            when entries.account_code = 'simulated_platform_commission' and entries.direction = 'credit' then entries.amount_mxn_minor
            when entries.account_code = 'simulated_platform_commission' and entries.direction = 'debit' then -entries.amount_mxn_minor
            else 0
          end) as commission_net_minor,
          pg_catalog.sum(case
            when entries.account_code = 'simulated_seller_net' and entries.direction = 'credit' then entries.amount_mxn_minor
            when entries.account_code = 'simulated_seller_net' and entries.direction = 'debit' then -entries.amount_mxn_minor
            else 0
          end) as seller_net_posted_minor
        from public.financial_ledger as entries
        where entries.transaction_id = transactions.id
      ) as ledger on true
      where transactions.created_at >= p_from_utc
        and transactions.created_at < p_to_exclusive_utc
        and (p_status is null or transactions.status = p_status)
        and (p_channel is null or transactions.channel = p_channel)
        and (p_category_id is null or transactions.listing_snapshot #>> '{category,id}' = p_category_id::text)
        and (
          v_query = ''
          or seller.username like v_pattern escape '!'
          or buyer.username like v_pattern escape '!'
          or pg_catalog.lower(transactions.listing_snapshot ->> 'title') like v_pattern escape '!'
        )
    ), page_rows as (
      select * from filtered
      order by created_at desc, id desc
      limit p_limit offset p_offset
    ), category_rows as (
      select
        category_name,
        pg_catalog.count(*) as completed_count,
        coalesce(pg_catalog.sum(price_mxn_minor), 0) as gross_minor,
        coalesce(pg_catalog.sum(commission_posted_net_minor::numeric), 0) as commission_net_minor
      from filtered
      where channel = 'internal' and status = 'completed'
      group by category_name
      order by gross_minor desc, category_name
      limit 20
    ), seller_rows as (
      select
        seller_username,
        pg_catalog.count(*) as completed_count,
        coalesce(pg_catalog.sum(price_mxn_minor), 0) as gross_minor,
        coalesce(pg_catalog.sum(commission_posted_net_minor::numeric), 0) as commission_net_minor
      from filtered
      where channel = 'internal' and status = 'completed'
      group by seller_username
      order by gross_minor desc, seller_username
      limit 20
    )
    select pg_catalog.jsonb_build_object(
      'generatedAt', pg_catalog.statement_timestamp(),
      'rowCount', (select pg_catalog.count(*)::text from filtered),
      'limit', p_limit,
      'offset', p_offset,
      'hasMore', (select pg_catalog.count(*) > p_offset + p_limit from filtered),
      'currentCommissionRateBps', (
        select rules.rate_bps from public.commission_rules as rules
        where rules.effective_from <= pg_catalog.statement_timestamp()
        order by rules.effective_from desc, rules.id desc limit 1
      ),
      'realCollectionConfigured', false,
      'summary', pg_catalog.jsonb_build_object(
        'internalCompletedCount', (select pg_catalog.count(*) filter (where channel = 'internal' and status = 'completed')::text from filtered),
        'internalGrossMxnMinor', (select coalesce(pg_catalog.sum(price_mxn_minor) filter (where channel = 'internal' and status = 'completed'), 0)::text from filtered),
        'externalClosureCount', (select pg_catalog.count(*) filter (where channel = 'external' and status = 'externally_closed')::text from filtered),
        'externalReportedMxnMinor', (select coalesce(pg_catalog.sum(price_mxn_minor) filter (where channel = 'external' and status = 'externally_closed'), 0)::text from filtered),
        'pendingCommissionMxnMinor', (select coalesce(pg_catalog.sum(commission_amount_mxn_minor) filter (where commission_status = 'pending'), 0)::text from filtered),
        'generatedCommissionMxnMinor', (select coalesce(pg_catalog.sum(commission_amount_mxn_minor) filter (where commission_status = 'simulated'), 0)::text from filtered),
        'reversedCommissionMxnMinor', (select coalesce(pg_catalog.sum(commission_amount_mxn_minor) filter (where commission_status = 'reversed'), 0)::text from filtered),
        'commissionPostedNetMxnMinor', (select coalesce(pg_catalog.sum(commission_posted_net_minor::numeric), 0)::text from filtered),
        'sellerNetPostedMxnMinor', (select coalesce(pg_catalog.sum(seller_net_posted_minor::numeric), 0)::text from filtered),
        'successfulPaymentCount', (select pg_catalog.count(*) filter (where payment_status in ('succeeded', 'refunded'))::text from filtered),
        'refundedPaymentCount', (select pg_catalog.count(*) filter (where payment_status = 'refunded')::text from filtered)
      ),
      'items', coalesce((
        select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
          'transactionId', page_rows.id::text,
          'createdAt', page_rows.created_at,
          'channel', page_rows.channel,
          'status', page_rows.status,
          'title', page_rows.listing_title,
          'category', page_rows.category_name,
          'sellerUsername', page_rows.seller_username,
          'buyerUsername', page_rows.buyer_username,
          'grossMxnMinor', page_rows.price_mxn_minor::text,
          'currency', page_rows.currency,
          'commissionRateBps', page_rows.commission_rate_bps,
          'commissionMxnMinor', page_rows.commission_amount_mxn_minor::text,
          'commissionStatus', page_rows.commission_status,
          'sellerNetMxnMinor', page_rows.seller_net_mxn_minor::text,
          'paymentStatus', page_rows.payment_status,
          'paymentMode', page_rows.payment_mode,
          'refundMxnMinor', page_rows.refund_amount_mxn_minor::text,
          'commissionPostedNetMxnMinor', page_rows.commission_posted_net_minor,
          'sellerNetPostedMxnMinor', page_rows.seller_net_posted_minor
        ) order by page_rows.created_at desc, page_rows.id desc)
        from page_rows
      ), '[]'::jsonb),
      'byCategory', coalesce((
        select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
          'category', category_rows.category_name,
          'completedCount', category_rows.completed_count::text,
          'grossMxnMinor', category_rows.gross_minor::text,
          'commissionPostedNetMxnMinor', category_rows.commission_net_minor::text
        ) order by category_rows.gross_minor desc, category_rows.category_name)
        from category_rows
      ), '[]'::jsonb),
      'bySeller', coalesce((
        select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
          'username', seller_rows.seller_username,
          'completedCount', seller_rows.completed_count::text,
          'grossMxnMinor', seller_rows.gross_minor::text,
          'commissionPostedNetMxnMinor', seller_rows.commission_net_minor::text
        ) order by seller_rows.gross_minor desc, seller_rows.seller_username)
        from seller_rows
      ), '[]'::jsonb),
      'categories', coalesce((
        select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
          'id', categories.id::text, 'name', categories.name
        ) order by categories.name)
        from public.categories as categories
      ), '[]'::jsonb),
      'commissionRules', coalesce((
        select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
          'rateBps', rules.rate_bps,
          'effectiveFrom', rules.effective_from,
          'createdAt', rules.created_at,
          'createdByUsername', profiles.username,
          'changeReason', rules.change_reason
        ) order by rules.effective_from desc, rules.id desc)
        from (
          select * from public.commission_rules
          order by effective_from desc, id desc limit 25
        ) as rules
        left join public.profiles as profiles on profiles.id = rules.created_by
      ), '[]'::jsonb)
    )
  );
end;
$$;

revoke all on function public.admin_finance_report(timestamptz, timestamptz, text, text, uuid, text, smallint, integer)
  from public, anon, authenticated, service_role;
grant execute on function public.admin_finance_report(timestamptz, timestamptz, text, text, uuid, text, smallint, integer) to authenticated;
