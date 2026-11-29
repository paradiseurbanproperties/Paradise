-- Fase 08: personal, private favorites for active marketplace listings.

create table public.favorites (
  user_id uuid not null default auth.uid()
    references public.profiles (id) on delete cascade,
  listing_id uuid not null
    references public.listings (id) on delete cascade,
  created_at timestamptz not null default pg_catalog.now(),
  primary key (user_id, listing_id)
);

create index favorites_user_created_at_idx
  on public.favorites (user_id, created_at desc, listing_id);

create index favorites_listing_created_at_idx
  on public.favorites (listing_id, created_at desc);

alter table public.favorites enable row level security;

create policy "Users read their favorites"
on public.favorites for select to authenticated
using (user_id = (select auth.uid()));

create policy "Users favorite active listings by other sellers"
on public.favorites for insert to authenticated
with check (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.listings as listings
    where listings.id = listing_id
      and listings.status = 'active'
      and listings.seller_id <> (select auth.uid())
  )
);

create policy "Users remove their favorites"
on public.favorites for delete to authenticated
using (user_id = (select auth.uid()));

revoke all on table public.favorites from public, anon, authenticated, service_role;
grant select, delete on table public.favorites to authenticated;
grant insert (listing_id) on table public.favorites to authenticated;
grant all on table public.favorites to service_role;
