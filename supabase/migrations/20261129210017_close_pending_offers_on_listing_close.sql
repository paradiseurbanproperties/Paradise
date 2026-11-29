-- Fase 10: cerrar ofertas competidoras junto con la reserva/cierre del artículo.
-- Migración forward-only; las migraciones previamente aplicadas no se editan.

alter table public.offer_status_history
  drop constraint offer_status_history_reason_code_check;

alter table public.offer_status_history
  add constraint offer_status_history_reason_code_check
  check (reason_code in (
    'created', 'accepted', 'rejected', 'withdrawn', 'countered', 'expired',
    'listing_unavailable'
  ));

create or replace function private.record_offer_status_history()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text;
begin
  if tg_op = 'UPDATE' and old.status is not distinct from new.status then
    return new;
  end if;

  v_reason := case
    when tg_op = 'INSERT' then 'created'
    else coalesce(
      nullif(pg_catalog.current_setting('app.offer_status_reason', true), ''),
      new.status
    )
  end;

  -- The response RPC uses the action name "reject"; history stores the state name.
  if v_reason = 'reject' then
    v_reason := 'rejected';
  end if;

  insert into public.offer_status_history (
    offer_id, previous_status, new_status, actor_id, reason_code
  ) values (
    new.id,
    case when tg_op = 'INSERT' then null else old.status end,
    new.status,
    case when v_reason in ('expired', 'listing_unavailable') then null else (select auth.uid()) end,
    v_reason
  );
  return new;
end;
$$;

revoke all on function private.record_offer_status_history()
  from public, anon, authenticated, service_role;

create function private.close_pending_offers_for_closed_listing()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (
    (new.channel = 'internal' and new.status = 'pending_payment')
    or (new.channel = 'external' and new.status = 'externally_closed')
  ) then
    return new;
  end if;

  perform pg_catalog.set_config('app.offer_status_reason', 'listing_unavailable', true);

  update public.offers as offers
  set status = 'rejected',
      responded_at = new.created_at
  from public.conversations as conversations
  where conversations.id = offers.conversation_id
    and conversations.listing_id = new.listing_id
    and offers.status = 'pending'
    and offers.id is distinct from new.offer_id;

  return new;
end;
$$;

revoke all on function private.close_pending_offers_for_closed_listing()
  from public, anon, authenticated, service_role;

create trigger transactions_close_pending_offers
after insert on public.transactions
for each row execute function private.close_pending_offers_for_closed_listing();
