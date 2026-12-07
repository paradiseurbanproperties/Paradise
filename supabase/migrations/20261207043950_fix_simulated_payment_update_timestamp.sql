-- Keep the payment update timestamp monotonic when a row is created and finalized in one RPC.

create or replace function public.process_simulated_payment(
  p_actor_user_id uuid,
  p_transaction_id uuid,
  p_client_request_id uuid,
  p_scenario text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_listing_id uuid;
  v_transaction public.transactions%rowtype;
  v_payment public.payments%rowtype;
  v_commission public.commissions%rowtype;
  v_payment_id uuid;
  v_event_id uuid;
  v_event_type text;
  v_payment_status text;
  v_transaction_status text;
  v_provider_event_id text;
  v_idempotent boolean := false;
  v_attempt_count integer;
  v_now timestamptz := pg_catalog.clock_timestamp();
begin
  if p_actor_user_id is null or p_transaction_id is null or p_client_request_id is null
     or p_scenario is null
     or p_scenario not in ('success', 'declined', 'pending', 'cancelled', 'provider_error') then
    raise exception using errcode = '22023', message = 'invalid simulated payment request';
  end if;

  select transactions.listing_id into v_listing_id
  from public.transactions as transactions
  where transactions.id = p_transaction_id
    and transactions.channel = 'internal'
    and transactions.buyer_id = p_actor_user_id;
  if not found then
    raise exception using errcode = '42501', message = 'payment unavailable';
  end if;

  perform 1 from public.listings where id = v_listing_id for update;
  if not found then
    raise exception using errcode = '42501', message = 'payment unavailable';
  end if;

  select transactions.* into v_transaction
  from public.transactions as transactions
  where transactions.id = p_transaction_id
    and transactions.buyer_id = p_actor_user_id
  for update;
  if not found then
    raise exception using errcode = '42501', message = 'payment unavailable';
  end if;

  select payments.* into v_payment
  from public.payments as payments
  where payments.buyer_id = p_actor_user_id
    and payments.client_request_id = p_client_request_id
  for update;
  if found then
    if v_payment.transaction_id <> p_transaction_id then
      raise exception using errcode = '23505', message = 'payment request key already used';
    end if;
    v_payment_id := v_payment.id;
  else
    if v_transaction.status <> 'pending_payment'
       or not private.user_is_eligible_to_publish(p_actor_user_id) then
      raise exception using errcode = '42501', message = 'payment unavailable';
    end if;

    select pg_catalog.count(*)::integer into v_attempt_count
    from public.payments as payments
    where payments.transaction_id = p_transaction_id
      and payments.created_at >= (v_now - interval '1 hour');
    if v_attempt_count >= 5 then
      raise exception using errcode = '55000', message = 'payment attempt limit reached';
    end if;
    if exists (
      select 1 from public.payments as payments
      where payments.transaction_id = p_transaction_id and payments.status = 'pending'
    ) then
      raise exception using errcode = '55000', message = 'an existing simulated payment is pending';
    end if;

    insert into public.payments (
      transaction_id, buyer_id, provider, mode, status,
      amount_mxn_minor, currency, client_request_id
    ) values (
      p_transaction_id, p_actor_user_id, 'paradise_simulator', 'simulated', 'pending',
      v_transaction.price_mxn_minor, v_transaction.currency, p_client_request_id
    ) returning id into v_payment_id;
    select payments.* into v_payment from public.payments as payments where payments.id = v_payment_id;
  end if;

  v_event_type := case p_scenario
    when 'success' then 'payment_succeeded'
    when 'declined' then 'payment_failed'
    when 'pending' then 'payment_pending'
    when 'cancelled' then 'payment_cancelled'
    else 'provider_error'
  end;
  v_provider_event_id := 'paradise-sim:' || p_client_request_id::text || ':' || v_event_type;

  select events.id into v_event_id
  from public.payment_events as events
  where events.provider_event_id = v_provider_event_id;
  if found then
    return pg_catalog.jsonb_build_object(
      'payment_id', v_payment_id, 'payment_status', v_payment.status,
      'transaction_status', v_transaction.status, 'mode', 'simulated',
      'idempotent', true
    );
  end if;

  if v_payment.status <> 'pending' or v_transaction.status <> 'pending_payment'
     or not private.user_is_eligible_to_publish(p_actor_user_id) then
    raise exception using errcode = '55000', message = 'simulated payment attempt is closed';
  end if;

  insert into public.payment_events (
    payment_id, provider_event_id, event_type, event_metadata, actor_id
  ) values (
    v_payment_id, v_provider_event_id, v_event_type,
    pg_catalog.jsonb_build_object('scenario', p_scenario, 'simulator_version', '1'),
    p_actor_user_id
  ) returning id into v_event_id;

  v_payment_status := case p_scenario
    when 'success' then 'succeeded'
    when 'declined' then 'failed'
    when 'cancelled' then 'cancelled'
    when 'provider_error' then 'failed'
    else 'pending'
  end;
  if v_payment_status <> 'pending' then
    v_now := greatest(pg_catalog.clock_timestamp(), v_payment.updated_at + interval '1 microsecond');
    update public.payments
    set status = v_payment_status, updated_at = v_now
    where id = v_payment_id;
  end if;

  v_transaction_status := v_transaction.status;
  if p_scenario = 'success' then
    select commissions.* into v_commission
    from public.commissions as commissions
    where commissions.transaction_id = p_transaction_id
    for update;
    if not found or v_commission.status <> 'pending' then
      raise exception using errcode = '55000', message = 'commission snapshot unavailable';
    end if;

    perform pg_catalog.set_config('app.transaction_status_actor_id', p_actor_user_id::text, true);
    perform pg_catalog.set_config('app.transaction_status_reason', 'payment_succeeded_simulated', true);
    update public.transactions
    set status = 'paid', updated_at = pg_catalog.clock_timestamp()
    where id = p_transaction_id and status = 'pending_payment';
    if not found then
      raise exception using errcode = '40001', message = 'transaction payment transition conflict';
    end if;

    perform pg_catalog.set_config('app.transaction_status_reason', 'awaiting_delivery', true);
    update public.transactions
    set status = 'awaiting_delivery', updated_at = pg_catalog.clock_timestamp()
    where id = p_transaction_id and status = 'paid';
    if not found then
      raise exception using errcode = '40001', message = 'transaction delivery transition conflict';
    end if;

    perform pg_catalog.set_config('app.commission_status_reason', 'payment_succeeded_simulated', true);
    update public.commissions
    set status = 'simulated', updated_at = pg_catalog.clock_timestamp()
    where transaction_id = p_transaction_id and status = 'pending';
    if not found then
      raise exception using errcode = '40001', message = 'commission transition conflict';
    end if;

    if v_payment.amount_mxn_minor > 0 then
      insert into public.financial_ledger (
        transaction_id, payment_id, payment_event_id, account_code, direction,
        amount_mxn_minor, currency, mode
      ) values (
        p_transaction_id, v_payment_id, v_event_id, 'simulated_clearing', 'debit',
        v_payment.amount_mxn_minor, v_payment.currency, 'simulated'
      );
      if v_commission.seller_net_mxn_minor > 0 then
        insert into public.financial_ledger (
          transaction_id, payment_id, payment_event_id, account_code, direction,
          amount_mxn_minor, currency, mode
        ) values (
          p_transaction_id, v_payment_id, v_event_id, 'simulated_seller_net', 'credit',
          v_commission.seller_net_mxn_minor, v_payment.currency, 'simulated'
        );
      end if;
      if v_commission.commission_amount_mxn_minor > 0 then
        insert into public.financial_ledger (
          transaction_id, payment_id, payment_event_id, account_code, direction,
          amount_mxn_minor, currency, mode
        ) values (
          p_transaction_id, v_payment_id, v_event_id, 'simulated_platform_commission', 'credit',
          v_commission.commission_amount_mxn_minor, v_payment.currency, 'simulated'
        );
      end if;
    end if;
    v_transaction_status := 'awaiting_delivery';
  end if;

  select payments.status into v_payment_status
  from public.payments as payments where payments.id = v_payment_id;

  return pg_catalog.jsonb_build_object(
    'payment_id', v_payment_id, 'payment_status', v_payment_status,
    'transaction_status', v_transaction_status, 'mode', 'simulated',
    'commission_amount_mxn_minor', case when p_scenario = 'success' then v_commission.commission_amount_mxn_minor else null end,
    'seller_net_mxn_minor', case when p_scenario = 'success' then v_commission.seller_net_mxn_minor else null end,
    'idempotent', v_idempotent
  );
end;
$$;
