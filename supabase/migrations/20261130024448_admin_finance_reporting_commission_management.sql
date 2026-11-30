-- Fase 13: reportes financieros de solo lectura y reglas de comisión versionadas.
-- No introduce cobros reales ni cambia transacciones históricas.

alter table public.commission_rules
  add column if not exists change_request_id uuid;

create unique index if not exists commission_rules_change_request_unique
  on public.commission_rules (change_request_id)
  where change_request_id is not null;

create table if not exists private.admin_commission_change_requests (
  request_id uuid primary key,
  actor_user_id uuid not null,
  desired_rate_bps integer not null check (desired_rate_bps between 0 and 10000),
  commission_rule_id uuid not null references public.commission_rules (id) on delete restrict,
  changed boolean not null,
  created_at timestamptz not null default pg_catalog.statement_timestamp()
);

alter table private.admin_commission_change_requests enable row level security;
revoke all on table private.admin_commission_change_requests from public, anon, authenticated, service_role;
drop trigger if exists admin_commission_change_requests_immutable on private.admin_commission_change_requests;
create trigger admin_commission_change_requests_immutable
before update or delete on private.admin_commission_change_requests
for each row execute function private.prevent_admin_audit_mutation();

-- Commission changes are audited without attaching the event to a user account.
alter table private.admin_audit_events
  alter column subject_user_id drop not null,
  add column if not exists previous_rate_bps integer,
  add column if not exists new_rate_bps integer;

alter table private.admin_audit_events
  drop constraint if exists admin_audit_events_no_self_action,
  drop constraint if exists admin_audit_events_action_code_check,
  drop constraint if exists admin_audit_events_reason_code_check,
  drop constraint if exists admin_audit_events_event_shape_check,
  drop constraint if exists admin_audit_events_rate_range_check;

alter table private.admin_audit_events
  add constraint admin_audit_events_no_self_action
    check (subject_user_id is null or actor_user_id <> subject_user_id),
  add constraint admin_audit_events_action_code_check
    check (action_code in (
      'account_status_changed',
      'admin_permission_granted',
      'admin_permission_revoked',
      'commission_rule_changed'
    )),
  add constraint admin_audit_events_reason_code_check
    check (reason_code in (
      'policy_violation', 'suspected_fraud', 'user_request', 'safety_risk',
      'compliance_review', 'appeal_approved', 'other_policy',
      'access_approved', 'access_removed', 'scope_adjusted',
      'commission_rate_changed'
    )),
  add constraint admin_audit_events_rate_range_check
    check (
      (previous_rate_bps is null and new_rate_bps is null)
      or (
        previous_rate_bps between 0 and 10000
        and new_rate_bps between 0 and 10000
      )
    ),
  add constraint admin_audit_events_event_shape_check
    check (
      (action_code = 'account_status_changed'
        and subject_user_id is not null
        and previous_status is not null
        and new_status is not null
        and previous_status <> new_status
        and permission_code is null
        and previous_rate_bps is null
        and new_rate_bps is null)
      or
      (action_code in ('admin_permission_granted', 'admin_permission_revoked')
        and subject_user_id is not null
        and previous_status is null
        and new_status is null
        and permission_code is not null
        and previous_rate_bps is null
        and new_rate_bps is null)
      or
      (action_code = 'commission_rule_changed'
        and subject_user_id is null
        and previous_status is null
        and new_status is null
        and permission_code is null
        and previous_rate_bps is not null
        and new_rate_bps is not null
        and previous_rate_bps <> new_rate_bps)
    );

create index if not exists admin_audit_events_finance_created_idx
  on private.admin_audit_events (created_at desc, id desc)
  where action_code = 'commission_rule_changed';

create or replace function public.admin_recent_audit_events(
  p_limit smallint default 50,
  p_offset integer default 0
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.current_user_has_active_aal2_admin_permission('accounts') then
    raise exception using errcode = '42501', message = 'administrator access required';
  end if;
  if p_limit is null or p_limit < 1 or p_limit > 100
     or p_offset is null or p_offset < 0 or p_offset > 5000 then
    raise exception using errcode = '22023', message = 'audit page out of range';
  end if;

  return (
    with visible_events as (
      select events.*
      from private.admin_audit_events as events
      where private.current_user_is_active_aal2_admin()
         or events.action_code = 'account_status_changed'
    ), page_rows as (
      select events.*
      from visible_events as events
      order by events.created_at desc, events.id desc
      limit p_limit offset p_offset
    )
    select pg_catalog.jsonb_build_object(
      'total', (select pg_catalog.count(*)::text from visible_events),
      'limit', p_limit,
      'offset', p_offset,
      'items', coalesce((
        select pg_catalog.jsonb_agg(
          pg_catalog.jsonb_build_object(
            'eventId', page_rows.id::text,
            'actorUserId', page_rows.actor_user_id::text,
            'actorUsername', actor.username,
            'subjectUserId', page_rows.subject_user_id::text,
            'subjectUsername', subject.username,
            'action', page_rows.action_code,
            'outcome', page_rows.outcome,
            'previousStatus', page_rows.previous_status,
            'newStatus', page_rows.new_status,
            'permissionCode', page_rows.permission_code,
            'previousRateBps', page_rows.previous_rate_bps,
            'newRateBps', page_rows.new_rate_bps,
            'reasonCode', page_rows.reason_code,
            'createdAt', page_rows.created_at
          ) order by page_rows.created_at desc, page_rows.id desc
        )
        from page_rows
        left join public.profiles as actor on actor.id = page_rows.actor_user_id
        left join public.profiles as subject on subject.id = page_rows.subject_user_id
      ), '[]'::jsonb)
    )
  );
end;
$$;

revoke all on function public.admin_recent_audit_events(smallint, integer)
  from public, anon, authenticated, service_role;
grant execute on function public.admin_recent_audit_events(smallint, integer) to authenticated;

create function public.admin_set_commission_rate(
  p_rate_bps integer,
  p_client_request_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_user_id uuid := (select auth.uid());
  v_existing private.admin_commission_change_requests%rowtype;
  v_previous_rule public.commission_rules%rowtype;
  v_new_rule public.commission_rules%rowtype;
  v_now timestamptz := pg_catalog.clock_timestamp();
begin
  if not private.current_user_is_active_aal2_admin() then
    raise exception using errcode = '42501', message = 'full administrator access required';
  end if;
  if p_client_request_id is null or p_rate_bps is null or p_rate_bps < 0 or p_rate_bps > 10000 then
    raise exception using errcode = '22023', message = 'invalid commission rate request';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(130013, 1);

  select requests.* into v_existing
  from private.admin_commission_change_requests as requests
  where requests.request_id = p_client_request_id;
  if found then
    if v_existing.actor_user_id <> v_actor_user_id
      or v_existing.desired_rate_bps <> p_rate_bps then
      raise exception using errcode = '22023', message = 'commission request id was already used';
    end if;
    select rules.* into v_new_rule
    from public.commission_rules as rules
    where rules.id = v_existing.commission_rule_id;
    return pg_catalog.jsonb_build_object(
      'changed', v_existing.changed,
      'rateBps', v_new_rule.rate_bps,
      'effectiveFrom', v_new_rule.effective_from,
      'ruleId', v_new_rule.id
    );
  end if;

  select rules.* into v_previous_rule
  from public.commission_rules as rules
  where rules.effective_from <= v_now
  order by rules.effective_from desc, rules.id desc
  limit 1;
  if not found then
    raise exception using errcode = '55000', message = 'no current commission rule';
  end if;
  if exists (
    select 1 from public.commission_rules as rules
    where rules.effective_from > v_now
  ) then
    raise exception using errcode = '55000', message = 'a future commission rate is already scheduled';
  end if;

  if v_previous_rule.rate_bps = p_rate_bps then
    insert into private.admin_commission_change_requests (
      request_id, actor_user_id, desired_rate_bps, commission_rule_id, changed
    ) values (
      p_client_request_id, v_actor_user_id, p_rate_bps, v_previous_rule.id, false
    );
    return pg_catalog.jsonb_build_object(
      'changed', false,
      'rateBps', v_previous_rule.rate_bps,
      'effectiveFrom', v_previous_rule.effective_from,
      'ruleId', v_previous_rule.id
    );
  end if;

  insert into public.commission_rules (
    rate_bps, currency, effective_from, change_reason, created_by, change_request_id
  ) values (
    p_rate_bps, 'MXN', v_now, 'admin_rate_change', v_actor_user_id, p_client_request_id
  ) returning * into v_new_rule;

  insert into private.admin_audit_events (
    actor_user_id, subject_user_id, action_code, outcome,
    previous_status, new_status, permission_code,
    previous_rate_bps, new_rate_bps, reason_code
  ) values (
    v_actor_user_id, null, 'commission_rule_changed', 'success',
    null, null, null,
    v_previous_rule.rate_bps, v_new_rule.rate_bps, 'commission_rate_changed'
  );

  insert into private.admin_commission_change_requests (
    request_id, actor_user_id, desired_rate_bps, commission_rule_id, changed
  ) values (
    p_client_request_id, v_actor_user_id, p_rate_bps, v_new_rule.id, true
  );

  return pg_catalog.jsonb_build_object(
    'changed', true,
    'rateBps', v_new_rule.rate_bps,
    'effectiveFrom', v_new_rule.effective_from,
    'ruleId', v_new_rule.id
  );
end;
$$;

revoke all on function public.admin_set_commission_rate(integer, uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.admin_set_commission_rate(integer, uuid) to authenticated;

create function public.admin_finance_report(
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
        pg_catalog.count(*) filter (where channel = 'internal' and status = 'completed') as completed_count,
        coalesce(pg_catalog.sum(price_mxn_minor) filter (where channel = 'internal' and status = 'completed'), 0) as gross_minor,
        coalesce(pg_catalog.sum(commission_posted_net_minor::numeric), 0) as commission_net_minor
      from filtered
      group by category_name
      order by gross_minor desc, category_name
      limit 20
    ), seller_rows as (
      select
        seller_username,
        pg_catalog.count(*) filter (where channel = 'internal' and status = 'completed') as completed_count,
        coalesce(pg_catalog.sum(price_mxn_minor) filter (where channel = 'internal' and status = 'completed'), 0) as gross_minor,
        coalesce(pg_catalog.sum(commission_posted_net_minor::numeric), 0) as commission_net_minor
      from filtered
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

create index if not exists transactions_admin_finance_created_idx
  on public.transactions (created_at desc, id desc);
