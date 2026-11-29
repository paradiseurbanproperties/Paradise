-- Fase 07 hardening: prevent direct authenticated INSERTs from recording consent.

drop policy "Users accept current listing policy" on public.listing_policy_acceptances;
revoke insert on table public.listing_policy_acceptances from authenticated;

create function public.accept_current_listing_policy(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_user_id is null or not exists (
    select 1
    from auth.users as users
    join private.account_controls as controls on controls.user_id = users.id
    where users.id = p_user_id
      and users.email_confirmed_at is not null
      and controls.account_status = 'active'
  ) then
    raise exception using errcode = '42501', message = 'active confirmed account required';
  end if;

  insert into public.listing_policy_acceptances (user_id, policy_version)
  values (p_user_id, 'listing-policy-2026-11-28-v1')
  on conflict (user_id, policy_version) do nothing;
end;
$$;

revoke all on function public.accept_current_listing_policy(uuid) from public, anon, authenticated, service_role;
grant execute on function public.accept_current_listing_policy(uuid) to service_role;
