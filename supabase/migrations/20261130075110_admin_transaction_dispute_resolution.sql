-- Moderation staff can inspect a bounded queue and close cases without changing
-- commercial or payment state. A participant cannot review their own case.
create function public.admin_list_transaction_disputes(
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
        transactions.listing_title_snapshot as item_title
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
revoke all on function public.admin_list_transaction_disputes(smallint, integer)
  from public, anon, authenticated, service_role;
grant execute on function public.admin_list_transaction_disputes(smallint, integer) to authenticated;

create function public.admin_resolve_transaction_dispute(
  p_dispute_id uuid,
  p_resolution_code text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_case private.transaction_disputes%rowtype;
  v_transaction public.transactions%rowtype;
  v_status text;
begin
  if not private.current_user_has_active_aal2_admin_permission('moderation') then
    raise exception 'Moderation required' using errcode = '42501';
  end if;
  if p_dispute_id is null or p_resolution_code not in (
    'agreement_recorded', 'resolved_externally', 'insufficient_information', 'outside_scope'
  ) or p_resolution_code is null then
    raise exception 'Invalid resolution' using errcode = '22023';
  end if;

  select * into v_case from private.transaction_disputes where id = p_dispute_id for update;
  if not found then
    raise exception 'Case unavailable' using errcode = '42501';
  end if;
  select * into v_transaction from public.transactions where id = v_case.transaction_id;
  if v_actor in (v_transaction.buyer_id, v_transaction.seller_id)
    or v_actor = v_case.opened_by then
    raise exception 'Case unavailable' using errcode = '42501';
  end if;

  v_status := case when p_resolution_code in ('agreement_recorded', 'resolved_externally')
    then 'resolved' else 'rejected' end;
  if v_case.status <> 'open' then
    if v_case.status = v_status and v_case.resolution_code = p_resolution_code then
      return pg_catalog.jsonb_build_object('changed', false, 'status', v_case.status);
    end if;
    raise exception 'Case already closed' using errcode = '22023';
  end if;

  update private.transaction_disputes set status = v_status,
    resolved_at = pg_catalog.statement_timestamp(), resolved_by = v_actor,
    resolution_code = p_resolution_code where id = p_dispute_id;
  insert into private.transaction_dispute_events (dispute_id, actor_id, action_code)
  values (p_dispute_id, v_actor, v_status);
  return pg_catalog.jsonb_build_object('changed', true, 'status', v_status);
end;
$$;
revoke all on function public.admin_resolve_transaction_dispute(uuid, text)
  from public, anon, authenticated, service_role;
grant execute on function public.admin_resolve_transaction_dispute(uuid, text) to authenticated;
