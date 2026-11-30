-- Correct the title snapshot projection in the admin queue.
create or replace function public.admin_list_transaction_disputes(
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
  v_actor uuid := (select auth.uid());
begin
  if not private.current_user_has_active_aal2_admin_permission('moderation') then
    raise exception 'Moderation required' using errcode = '42501';
  end if;
  if p_limit is null or p_limit not between 1 and 50
    or p_offset is null or p_offset not between 0 and 5000 then
    raise exception 'Invalid page' using errcode = '22023';
  end if;

  return (
    with eligible as (
      select cases.id, cases.transaction_id, cases.opened_by,
        cases.reason_code, cases.details, cases.opened_at,
        coalesce(nullif(transactions.listing_snapshot ->> 'title', ''), 'Artículo sin título') as item_title
      from private.transaction_disputes as cases
      join public.transactions as transactions on transactions.id = cases.transaction_id
      where cases.status = 'open'
        and v_actor not in (transactions.buyer_id, transactions.seller_id)
    ), page as (
      select * from eligible order by opened_at, id limit p_limit offset p_offset
    )
    select pg_catalog.jsonb_build_object(
      'total', (select pg_catalog.count(*)::text from eligible),
      'items', coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'disputeId', page.id,
        'transactionId', page.transaction_id,
        'reasonCode', page.reason_code,
        'details', page.details,
        'openedAt', page.opened_at,
        'itemTitle', page.item_title
      ) order by page.opened_at, page.id) from page), '[]'::jsonb)
    )
  );
end;
$$;
