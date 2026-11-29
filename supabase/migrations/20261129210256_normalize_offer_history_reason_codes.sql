-- Normaliza los nombres de acción a los estados almacenados en el historial.
-- Se conserva forward-only porque la función anterior ya está aplicada localmente.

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

  v_reason := case v_reason
    when 'reject' then 'rejected'
    when 'withdraw' then 'withdrawn'
    else v_reason
  end;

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
