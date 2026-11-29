create or replace function private.guard_payment_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if row(old.id, old.transaction_id, old.buyer_id, old.provider, old.mode,
      old.amount_mxn_minor, old.currency, old.client_request_id, old.created_at)
     is distinct from
     row(new.id, new.transaction_id, new.buyer_id, new.provider, new.mode,
      new.amount_mxn_minor, new.currency, new.client_request_id, new.created_at) then
    raise exception using errcode = '42501', message = 'payment snapshot is immutable';
  end if;
  if new.updated_at < old.updated_at then
    new.updated_at := old.updated_at;
  end if;
  if old.status = new.status then
    raise exception using errcode = '42501', message = 'payment transition not allowed';
  end if;
  if not (
    (old.status = 'pending' and new.status in ('succeeded', 'failed', 'cancelled'))
    or (old.status = 'succeeded' and new.status = 'refunded')
  ) then
    raise exception using errcode = '42501', message = 'payment transition not allowed';
  end if;
  return new;
end;
$$;

revoke all on function private.guard_payment_update() from public, anon, authenticated, service_role;
