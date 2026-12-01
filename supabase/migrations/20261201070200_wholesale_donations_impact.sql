-- Wholesale pricing and community donations. Donation totals include completed handoffs only.

alter table public.listings
  add column wholesale_min_quantity integer,
  add column wholesale_price_mxn_minor bigint,
  add constraint listings_wholesale_price_pair check (
    (wholesale_min_quantity is null and wholesale_price_mxn_minor is null)
    or (
      wholesale_min_quantity is not null and wholesale_price_mxn_minor is not null
      and
      wholesale_min_quantity between 2 and 1000000
      and wholesale_price_mxn_minor between 0 and price_mxn_minor
    )
  );

grant insert (wholesale_min_quantity, wholesale_price_mxn_minor)
  on public.listings to authenticated;
grant update (wholesale_min_quantity, wholesale_price_mxn_minor)
  on public.listings to authenticated;

create or replace view public.marketplace_listings
with (security_invoker = true)
as
select
  listings.id,
  listings.category_id,
  categories.name as category_name,
  categories.slug as category_slug,
  listings.title,
  listings.description,
  listings.brand,
  listings.physical_condition,
  listings.circularity_type,
  listings.price_mxn_minor,
  listings.currency,
  listings.weight_grams,
  listings.municipality,
  listings.state,
  listings.delivery_options,
  listings.is_price_negotiable,
  listings.created_at,
  listings.updated_at,
  listings.search_document,
  profiles.username as seller_username,
  profiles.display_name as seller_display_name,
  profiles.avatar_path as seller_avatar_path,
  public.is_public_listing_seller_verified(listings.id) as seller_verified,
  primary_image.storage_path as primary_image_path,
  primary_image.alt_text as primary_image_alt,
  primary_image.width as primary_image_width,
  primary_image.height as primary_image_height,
  listings.wholesale_min_quantity,
  listings.wholesale_price_mxn_minor
from public.listings as listings
join public.categories as categories on categories.id = listings.category_id
join public.profiles as profiles on profiles.id = listings.seller_id
left join lateral (
  select images.storage_path, images.alt_text, images.width, images.height
  from public.listing_images as images
  where images.listing_id = listings.id
  order by images.position, images.id
  limit 1
) as primary_image on true
where listings.status = 'active'
  and categories.is_active;

revoke all on public.marketplace_listings from public, anon, authenticated, service_role;
grant select on public.marketplace_listings to anon, authenticated, service_role;

create table public.organizations (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  owner_id uuid not null unique references public.profiles (id) on delete restrict,
  name text not null,
  organization_type text not null check (organization_type in ('school', 'nonprofit', 'public_institution', 'community')),
  website text,
  municipality text not null,
  state text not null,
  verification_status text not null default 'pending' check (verification_status in ('pending', 'approved', 'rejected')),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  constraint organizations_name_length check (pg_catalog.char_length(pg_catalog.btrim(name)) between 2 and 120),
  constraint organizations_municipality_length check (pg_catalog.char_length(pg_catalog.btrim(municipality)) between 2 and 120),
  constraint organizations_state_length check (pg_catalog.char_length(pg_catalog.btrim(state)) between 2 and 120),
  constraint organizations_website_length check (website is null or (pg_catalog.char_length(website) <= 300 and website ~* '^https?://'))
);

create table public.donation_requests (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete restrict,
  title text not null,
  description text not null,
  material_type text not null check (material_type in ('school_supplies', 'electronics', 'furniture', 'books', 'recyclables', 'organic_waste', 'other')),
  quantity numeric(12, 3) not null check (quantity > 0 and quantity <= 1000000000),
  unit text not null check (unit in ('pieza', 'kg', 'g', 'litro', 'paquete', 'otro')),
  status text not null default 'open' check (status in ('open', 'fulfilled', 'closed')),
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  constraint donation_requests_title_length check (pg_catalog.char_length(pg_catalog.btrim(title)) between 5 and 120),
  constraint donation_requests_description_length check (pg_catalog.char_length(pg_catalog.btrim(description)) between 20 and 2000),
  constraint donation_requests_organic_unit check (material_type <> 'organic_waste' or unit in ('kg', 'g'))
);

create table public.donation_offers (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  request_id uuid not null references public.donation_requests (id) on delete restrict,
  donor_id uuid not null references public.profiles (id) on delete restrict,
  offered_quantity numeric(12, 3) not null check (offered_quantity > 0 and offered_quantity <= 1000000000),
  note text,
  status text not null default 'offered' check (status in ('offered', 'accepted', 'delivered', 'completed', 'rejected', 'withdrawn')),
  reported_utilized_quantity numeric(12, 3) not null default 0 check (reported_utilized_quantity between 0 and 1000000000),
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  constraint donation_offers_note_length check (note is null or pg_catalog.char_length(pg_catalog.btrim(note)) <= 1000)
);

create index donation_requests_public_queue_idx
  on public.donation_requests (created_at desc, id) where status = 'open';
create index donation_requests_organization_idx
  on public.donation_requests (organization_id, created_at desc, id);
create index donation_offers_donor_idx
  on public.donation_offers (donor_id, created_at desc, id);
create index donation_offers_request_idx
  on public.donation_offers (request_id, created_at desc, id);

create function private.current_user_owns_organization(p_organization_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.organizations organization
    where organization.id = p_organization_id and organization.owner_id = (select auth.uid()));
$$;
revoke all on function private.current_user_owns_organization(uuid) from public, anon, authenticated, service_role;
grant execute on function private.current_user_owns_organization(uuid) to authenticated;

create function public.get_my_organization()
returns table (
  id uuid,
  name text,
  organization_type text,
  website text,
  municipality text,
  state text,
  verification_status text,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select organization.id, organization.name, organization.organization_type, organization.website,
    organization.municipality, organization.state, organization.verification_status, organization.created_at
  from public.organizations organization where organization.owner_id = (select auth.uid());
$$;
revoke all on function public.get_my_organization() from public, anon, authenticated, service_role;
grant execute on function public.get_my_organization() to authenticated;

alter table public.organizations enable row level security;
alter table public.donation_requests enable row level security;
alter table public.donation_offers enable row level security;

create policy "Owners read their organization"
  on public.organizations for select to authenticated
  using (owner_id = (select auth.uid()));
create policy "Anyone reads approved organizations"
  on public.organizations for select to anon, authenticated
  using (verification_status = 'approved');
create policy "Eligible users submit organization profiles"
  on public.organizations for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and verification_status = 'pending'
    and reviewed_at is null and reviewed_by is null
  );
create policy "Owners edit pending or rejected profiles"
  on public.organizations for update to authenticated
  using (owner_id = (select auth.uid()) and verification_status in ('pending', 'rejected'))
  with check (
    owner_id = (select auth.uid())
    and verification_status in ('pending', 'rejected')
    and reviewed_at is null and reviewed_by is null
  );
create policy "AAL2 admins review organization profiles"
  on public.organizations for update to authenticated
  using (
    private.current_user_has_active_aal2_admin_permission('moderation')
  )
  with check (
    private.current_user_has_active_aal2_admin_permission('moderation')
    and verification_status in ('approved', 'rejected')
    and reviewed_at is not null and reviewed_by = (select auth.uid())
  );
create policy "AAL2 admins read organization profiles"
  on public.organizations for select to authenticated
  using (private.current_user_has_active_aal2_admin_permission('moderation'));

create policy "Anyone reads open requests from approved organizations"
  on public.donation_requests for select to anon, authenticated
  using (
    status = 'open'
    and exists (select 1 from public.organizations organization
      where organization.id = organization_id and organization.verification_status = 'approved')
  );
create policy "Organization owners read their requests"
  on public.donation_requests for select to authenticated
  using (private.current_user_owns_organization(organization_id));
create policy "Approved organization owners manage requests"
  on public.donation_requests for insert to authenticated
  with check (status = 'open' and private.current_user_owns_organization(organization_id)
    and exists (select 1 from public.organizations organization where organization.id = organization_id and organization.verification_status = 'approved'));
create policy "Approved organization owners update requests"
  on public.donation_requests for update to authenticated
  using (private.current_user_owns_organization(organization_id) and exists (select 1 from public.organizations organization where organization.id = organization_id and organization.verification_status = 'approved'))
  with check (private.current_user_owns_organization(organization_id) and exists (select 1 from public.organizations organization where organization.id = organization_id and organization.verification_status = 'approved'));

create policy "Donors and recipient organizations read offers"
  on public.donation_offers for select to authenticated
  using (
    donor_id = (select auth.uid())
    or exists (select 1 from public.donation_requests request
      where request.id = request_id and private.current_user_owns_organization(request.organization_id))
  );

revoke all on public.organizations, public.donation_requests, public.donation_offers from public, anon, authenticated, service_role;
grant select (id, name, organization_type, website, municipality, state, verification_status, created_at, updated_at) on public.organizations to anon, authenticated;
grant select on public.donation_requests to anon, authenticated;
grant insert (owner_id, name, organization_type, website, municipality, state) on public.organizations to authenticated;
grant update (name, organization_type, website, municipality, state) on public.organizations to authenticated;
grant update (verification_status, reviewed_at, reviewed_by) on public.organizations to authenticated;
grant insert (organization_id, title, description, material_type, quantity, unit) on public.donation_requests to authenticated;
grant update (title, description, material_type, quantity, unit) on public.donation_requests to authenticated;
grant select (id, request_id, offered_quantity, note, status, created_at, updated_at) on public.donation_offers to authenticated;
grant all on public.organizations, public.donation_requests, public.donation_offers to service_role;

create function public.submit_donation_offer(
  p_request_id uuid,
  p_quantity numeric,
  p_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_offer_id uuid;
begin
  if v_user_id is null or p_quantity <= 0 or p_quantity > 1000000000
    or (p_note is not null and pg_catalog.char_length(pg_catalog.btrim(p_note)) > 1000) then
    raise exception 'Invalid donation offer' using errcode = '22023';
  end if;
  if not private.user_is_eligible_to_publish(v_user_id) then
    raise exception 'Account is not eligible' using errcode = '42501';
  end if;
  perform 1 from public.donation_requests request
    join public.organizations organization on organization.id = request.organization_id
    where request.id = p_request_id and request.status = 'open'
      and organization.verification_status = 'approved' and organization.owner_id <> v_user_id
    for update of request;
  if not found then
    raise exception 'Donation request is unavailable' using errcode = '42501';
  end if;
  insert into public.donation_offers (request_id, donor_id, offered_quantity, note)
  values (p_request_id, v_user_id, p_quantity, nullif(pg_catalog.btrim(p_note), ''))
  returning id into v_offer_id;
  return v_offer_id;
end;
$$;

create function public.transition_donation_offer(p_offer_id uuid, p_action text, p_utilized_quantity numeric default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_offer public.donation_offers%rowtype;
  v_org_owner uuid;
  v_next_status text;
begin
  if v_user_id is null or p_action not in ('accept', 'reject', 'mark_delivered', 'confirm_received', 'withdraw') then
    raise exception 'Invalid donation transition' using errcode = '22023';
  end if;
  select offer.* into v_offer from public.donation_offers offer where offer.id = p_offer_id for update;
  if not found then raise exception 'Donation offer not found' using errcode = 'P0002'; end if;
  perform 1 from public.donation_requests request where request.id = v_offer.request_id for update;
  select organization.owner_id into v_org_owner
    from public.donation_requests request join public.organizations organization on organization.id = request.organization_id
    where request.id = v_offer.request_id;
  if p_action in ('accept', 'reject', 'confirm_received') and v_user_id = v_org_owner then
    if p_action = 'accept' and v_offer.status = 'offered' then v_next_status := 'accepted';
    elsif p_action = 'reject' and v_offer.status = 'offered' then v_next_status := 'rejected';
    elsif p_action = 'confirm_received' and v_offer.status = 'delivered'
      and p_utilized_quantity between 0 and v_offer.offered_quantity then v_next_status := 'completed';
    end if;
  elsif v_user_id = v_offer.donor_id then
    if p_action = 'mark_delivered' and v_offer.status = 'accepted' then v_next_status := 'delivered';
    elsif p_action = 'withdraw' and v_offer.status = 'offered' then v_next_status := 'withdrawn';
    end if;
  end if;
  if v_next_status is null then raise exception 'Transition not allowed' using errcode = '42501'; end if;
  update public.donation_offers set status = v_next_status,
    reported_utilized_quantity = case when p_action = 'confirm_received' then p_utilized_quantity else reported_utilized_quantity end,
    updated_at = pg_catalog.now() where id = p_offer_id;
  if v_next_status = 'completed' then
    update public.donation_requests request set status = 'fulfilled', updated_at = pg_catalog.now()
      where request.id = v_offer.request_id
        and request.status = 'open'
        and request.quantity <= (select coalesce(pg_catalog.sum(completed.offered_quantity), 0)
          from public.donation_offers completed where completed.request_id = request.id and completed.status = 'completed');
    if exists (select 1 from public.donation_requests request where request.id = v_offer.request_id and request.status = 'fulfilled') then
      update public.donation_offers set status = 'rejected', updated_at = pg_catalog.now()
        where request_id = v_offer.request_id and status = 'offered';
    end if;
  end if;
  return v_next_status;
end;
$$;

revoke all on function public.submit_donation_offer(uuid, numeric, text) from public, anon, authenticated, service_role;
grant execute on function public.submit_donation_offer(uuid, numeric, text) to authenticated;
revoke all on function public.transition_donation_offer(uuid, text, numeric) from public, anon, authenticated, service_role;
grant execute on function public.transition_donation_offer(uuid, text, numeric) to authenticated;

alter function public.get_circular_impact_summary() rename to get_circular_impact_summary_base;
revoke all on function public.get_circular_impact_summary_base() from public, anon, authenticated, service_role;

create function public.get_circular_impact_summary()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with completed_donations as materialized (
    select offer.id, offer.reported_utilized_quantity, request.material_type, request.unit,
      request.organization_id, organization.organization_type
    from public.donation_offers offer
    join public.donation_requests request on request.id = offer.request_id
    join public.organizations organization on organization.id = request.organization_id
    where offer.status = 'completed'
  ), existing_summary as (
    select public.get_circular_impact_summary_base() as value
  )
  select existing_summary.value || pg_catalog.jsonb_build_object(
    'completedDonations', (select pg_catalog.count(*)::text from completed_donations),
    'benefitedSchools', (select pg_catalog.count(distinct organization_id)::text from completed_donations where organization_type = 'school'),
    'reportedOrganicWasteGrams', (select pg_catalog.sum(reported_utilized_quantity)::text from completed_donations where material_type = 'organic_waste' and unit = 'g'),
    'reportedOrganicWasteKg', (select pg_catalog.sum(reported_utilized_quantity)::text from completed_donations where material_type = 'organic_waste' and unit = 'kg')
  ) from existing_summary;
$$;

revoke all on function public.get_circular_impact_summary() from public, anon, authenticated, service_role;
grant execute on function public.get_circular_impact_summary() to anon, authenticated, service_role;
