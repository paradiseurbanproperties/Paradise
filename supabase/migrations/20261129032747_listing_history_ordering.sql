-- Preserve event ordering within a single transaction and allow privileged
-- moderators to inspect the immutable decision history after leaving queue.

create or replace function private.capture_listing_price_history()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.listing_price_history (
    listing_id, previous_price_mxn_minor, new_price_mxn_minor,
    currency, changed_by, changed_at
  ) values (
    new.id,
    case when tg_op = 'INSERT' then null else old.price_mxn_minor end,
    new.price_mxn_minor,
    new.currency,
    auth.uid(),
    pg_catalog.clock_timestamp()
  );
  return new;
end;
$$;

create or replace function private.capture_listing_status_history()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason_code text;
begin
  if tg_op = 'INSERT' then
    v_reason_code := 'created';
  else
    v_reason_code := coalesce(
      nullif(pg_catalog.current_setting('app.listing_status_reason', true), ''),
      'internal_transition'
    );
  end if;

  insert into public.listing_status_history (
    listing_id, previous_status, new_status, reason_code, actor_id, changed_at
  ) values (
    new.id,
    case when tg_op = 'INSERT' then null else old.status end,
    new.status,
    v_reason_code,
    auth.uid(),
    pg_catalog.clock_timestamp()
  );
  return new;
end;
$$;

drop policy "AAL2 administrators read pending listing status history"
  on public.listing_status_history;

create policy "AAL2 administrators read listing status history"
on public.listing_status_history for select to authenticated
using (
  (select auth.jwt() ->> 'aal') = 'aal2'
  and exists (
    select 1 from public.user_roles as roles
    where roles.user_id = (select auth.uid()) and roles.role = 'admin'
  )
);
