-- Fase 07: guardar aceptación versionada y hacerla requisito en Postgres.
-- El version string debe cambiar junto con la política y las reglas RLS/trigger.

create table public.listing_policy_acceptances (
  user_id uuid not null references auth.users (id) on delete cascade,
  policy_version text not null,
  accepted_at timestamptz not null default pg_catalog.now(),
  primary key (user_id, policy_version),
  constraint listing_policy_acceptances_version_length check (
    pg_catalog.char_length(policy_version) between 1 and 40
  )
);

alter table public.listing_policy_acceptances enable row level security;

create policy "Users read their listing policy acceptances"
on public.listing_policy_acceptances for select to authenticated
using (user_id = (select auth.uid()));

create policy "Users accept current listing policy"
on public.listing_policy_acceptances for insert to authenticated
with check (
  user_id = (select auth.uid())
  and policy_version = 'listing-policy-2026-11-28-v1'
);

revoke all on table public.listing_policy_acceptances from public, anon, authenticated, service_role;
grant select on table public.listing_policy_acceptances to authenticated;
grant insert (user_id, policy_version) on public.listing_policy_acceptances to authenticated;

create function private.require_listing_policy_acceptance()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'pending_review'
    and old.status is distinct from new.status
    and not exists (
      select 1
      from public.listing_policy_acceptances as acceptances
      where acceptances.user_id = new.seller_id
        and acceptances.policy_version = 'listing-policy-2026-11-28-v1'
    )
  then
    raise exception using errcode = '42501', message = 'current listing policy acceptance required';
  end if;

  return new;
end;
$$;

revoke all on function private.require_listing_policy_acceptance() from public, anon, authenticated, service_role;

create trigger listings_require_policy_acceptance
before update of status on public.listings
for each row execute function private.require_listing_policy_acceptance();
