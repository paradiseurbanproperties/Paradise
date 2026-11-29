-- Fase 07: circular listings with private, metadata-bound product images.
-- This migration is intended for the isolated local stack first; never apply
-- it to the legacy real-estate project.

create table private.account_controls (
  user_id uuid primary key references auth.users (id) on delete cascade,
  account_status text not null default 'active'
    check (account_status in ('active', 'suspended', 'restricted', 'closed')),
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now()
);

alter table private.account_controls enable row level security;
create index account_controls_status_updated_idx
  on private.account_controls (account_status, updated_at desc);
create trigger account_controls_set_updated_at
before update on private.account_controls
for each row execute function private.set_updated_at();
revoke all on table private.account_controls from public, anon, authenticated, service_role;
grant all on table private.account_controls to service_role;

insert into private.account_controls (user_id)
select users.id
from auth.users as users
on conflict (user_id) do nothing;

create function private.provision_account_controls()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into private.account_controls (user_id)
  values (new.id)
  on conflict (user_id) do nothing;
  return new;
end;
$$;

revoke all on function private.provision_account_controls() from public, anon, authenticated, service_role;

create trigger on_auth_user_created_account_controls
after insert on auth.users
for each row execute function private.provision_account_controls();

create function private.user_is_eligible_to_publish(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_user_id is not null
    and exists (
      select 1
      from private.account_controls as controls
      where controls.user_id = p_user_id
        and controls.account_status = 'active'
    )
    and exists (
      select 1
      from auth.users as users
      where users.id = p_user_id
        and users.email_confirmed_at is not null
    )
    and coalesce((
      select requests.status = 'approved'
      from public.verification_requests as requests
      where requests.user_id = p_user_id
      order by requests.created_at desc, requests.id desc
      limit 1
    ), false);
$$;

revoke all on function private.user_is_eligible_to_publish(uuid) from public, anon, authenticated, service_role;

create function public.can_current_user_publish_listings()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.user_is_eligible_to_publish((select auth.uid()));
$$;

revoke all on function public.can_current_user_publish_listings() from public, anon, authenticated, service_role;
grant execute on function public.can_current_user_publish_listings() to authenticated;

create table public.listings (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  seller_id uuid not null default auth.uid()
    references public.profiles (id) on delete restrict,
  category_id uuid not null references public.categories (id) on delete restrict,
  title text not null,
  description text not null,
  brand text,
  physical_condition text not null
    check (physical_condition in ('new', 'like_new', 'good', 'fair', 'for_parts')),
  circularity_type text not null
    check (circularity_type in ('reused', 'restored', 'refurbished', 'recycled_material', 'reusable_material')),
  price_mxn_minor bigint not null check (price_mxn_minor between 0 and 999999999999),
  currency text not null default 'MXN' check (currency = 'MXN'),
  status text not null default 'draft'
    check (status in ('draft', 'pending_review', 'active', 'reserved', 'sold', 'paused', 'rejected', 'archived')),
  weight_grams integer,
  municipality text,
  state text,
  delivery_options text[] not null default array['pickup']::text[],
  is_price_negotiable boolean not null default false,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  constraint listings_title_length check (pg_catalog.char_length(pg_catalog.btrim(title)) between 3 and 100),
  constraint listings_description_length check (pg_catalog.char_length(pg_catalog.btrim(description)) between 20 and 5000),
  constraint listings_brand_length check (brand is null or pg_catalog.char_length(pg_catalog.btrim(brand)) between 1 and 80),
  constraint listings_weight_grams_range check (weight_grams is null or weight_grams between 1 and 2500000),
  constraint listings_municipality_length check (municipality is null or pg_catalog.char_length(pg_catalog.btrim(municipality)) between 1 and 120),
  constraint listings_state_length check (state is null or pg_catalog.char_length(pg_catalog.btrim(state)) between 1 and 120),
  constraint listings_delivery_options check (
    pg_catalog.cardinality(delivery_options) between 1 and 3
    and delivery_options <@ array['pickup', 'shipping', 'local_delivery']::text[]
  )
);

create index listings_seller_created_idx
  on public.listings (seller_id, created_at desc);
create index listings_active_category_created_idx
  on public.listings (category_id, created_at desc)
  where status = 'active';
create index listings_active_price_created_idx
  on public.listings (category_id, price_mxn_minor, created_at desc)
  where status = 'active';
create index listings_moderation_queue_idx
  on public.listings (created_at, id)
  where status = 'pending_review';

create table public.listing_price_history (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete cascade,
  previous_price_mxn_minor bigint,
  new_price_mxn_minor bigint not null,
  currency text not null default 'MXN' check (currency = 'MXN'),
  changed_by uuid references auth.users (id) on delete set null,
  changed_at timestamptz not null default pg_catalog.now(),
  constraint listing_price_history_amounts check (
    (previous_price_mxn_minor is null or previous_price_mxn_minor between 0 and 999999999999)
    and new_price_mxn_minor between 0 and 999999999999
  )
);

create index listing_price_history_listing_changed_idx
  on public.listing_price_history (listing_id, changed_at desc, id desc);

create table public.listing_status_history (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete cascade,
  previous_status text check (previous_status is null or previous_status in (
    'draft', 'pending_review', 'active', 'reserved', 'sold', 'paused', 'rejected', 'archived'
  )),
  new_status text not null check (new_status in (
    'draft', 'pending_review', 'active', 'reserved', 'sold', 'paused', 'rejected', 'archived'
  )),
  reason_code text not null check (reason_code in (
    'created', 'submitted_for_review', 'seller_paused', 'seller_archived',
    'moderation_approved', 'prohibited_item', 'incomplete_listing', 'image_policy',
    'other', 'internal_transition'
  )),
  actor_id uuid references auth.users (id) on delete set null,
  changed_at timestamptz not null default pg_catalog.now()
);

create index listing_status_history_listing_changed_idx
  on public.listing_status_history (listing_id, changed_at desc, id desc);

create table public.listing_images (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete cascade,
  storage_path text not null unique,
  alt_text text not null default '',
  position smallint not null check (position between 0 and 9),
  mime_type text not null default 'image/webp' check (mime_type = 'image/webp'),
  byte_size integer not null check (byte_size between 1 and 4194304),
  width integer not null check (width between 1 and 4000),
  height integer not null check (height between 1 and 4000),
  created_at timestamptz not null default pg_catalog.now(),
  constraint listing_images_alt_text_length check (pg_catalog.char_length(alt_text) <= 250),
  constraint listing_images_storage_path_format check (
    storage_path ~ (
      '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/'
      || listing_id::text
      || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\.webp$'
    )
  ),
  constraint listing_images_listing_position_unique unique (listing_id, position)
);

create index listing_images_listing_position_idx
  on public.listing_images (listing_id, position, id);

create function private.capture_listing_price_history()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.listing_price_history (
    listing_id, previous_price_mxn_minor, new_price_mxn_minor, currency, changed_by
  ) values (
    new.id,
    case when tg_op = 'INSERT' then null else old.price_mxn_minor end,
    new.price_mxn_minor,
    new.currency,
    auth.uid()
  );
  return new;
end;
$$;

revoke all on function private.capture_listing_price_history() from public, anon, authenticated, service_role;

create trigger listings_capture_initial_price
after insert on public.listings
for each row execute function private.capture_listing_price_history();

create trigger listings_capture_price_change
after update of price_mxn_minor on public.listings
for each row when (old.price_mxn_minor is distinct from new.price_mxn_minor)
execute function private.capture_listing_price_history();

create function private.capture_listing_status_history()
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
    listing_id, previous_status, new_status, reason_code, actor_id
  ) values (
    new.id,
    case when tg_op = 'INSERT' then null else old.status end,
    new.status,
    v_reason_code,
    auth.uid()
  );
  return new;
end;
$$;

revoke all on function private.capture_listing_status_history() from public, anon, authenticated, service_role;

create trigger listings_capture_initial_status
after insert on public.listings
for each row execute function private.capture_listing_status_history();

create trigger listings_capture_status_change
after update of status on public.listings
for each row when (old.status is distinct from new.status)
execute function private.capture_listing_status_history();

create trigger listings_set_updated_at
before update on public.listings
for each row execute function private.set_updated_at();

alter table public.listings enable row level security;
alter table public.listing_images enable row level security;
alter table public.listing_price_history enable row level security;
alter table public.listing_status_history enable row level security;

create policy "Anyone reads visible listings"
on public.listings for select to anon, authenticated
using (status in ('active', 'reserved', 'sold'));

create policy "Sellers read their listings"
on public.listings for select to authenticated
using (seller_id = (select auth.uid()));

create policy "AAL2 administrators read pending listings"
on public.listings for select to authenticated
using (
  (select auth.jwt() ->> 'aal') = 'aal2'
  and exists (
    select 1 from public.user_roles as roles
    where roles.user_id = (select auth.uid()) and roles.role = 'admin'
  )
  and status = 'pending_review'
);

create policy "Sellers create listing drafts"
on public.listings for insert to authenticated
with check (
  seller_id = (select auth.uid())
  and status = 'draft'
  and exists (select 1 from public.categories as categories where categories.id = category_id and categories.is_active)
);

create policy "Sellers edit their unpublished listings"
on public.listings for update to authenticated
using (
  seller_id = (select auth.uid())
  and status in ('draft', 'paused', 'rejected')
)
with check (
  seller_id = (select auth.uid())
  and status in ('draft', 'paused', 'rejected')
  and exists (select 1 from public.categories as categories where categories.id = category_id and categories.is_active)
);

create policy "Anyone reads images of visible listings"
on public.listing_images for select to anon, authenticated
using (
  exists (
    select 1 from public.listings as listings
    where listings.id = listing_id and listings.status in ('active', 'reserved', 'sold')
  )
);

create policy "Sellers read images of their listings"
on public.listing_images for select to authenticated
using (
  exists (
    select 1 from public.listings as listings
    where listings.id = listing_id and listings.seller_id = (select auth.uid())
  )
);

create policy "AAL2 administrators read pending listing images"
on public.listing_images for select to authenticated
using (
  (select auth.jwt() ->> 'aal') = 'aal2'
  and exists (
    select 1 from public.user_roles as roles
    where roles.user_id = (select auth.uid()) and roles.role = 'admin'
  )
  and exists (
    select 1 from public.listings as listings
    where listings.id = listing_id and listings.status = 'pending_review'
  )
);

create policy "Sellers read their listing price history"
on public.listing_price_history for select to authenticated
using (
  exists (
    select 1 from public.listings as listings
    where listings.id = listing_id and listings.seller_id = (select auth.uid())
  )
);

create policy "Anyone reads visible listing price history"
on public.listing_price_history for select to anon, authenticated
using (
  exists (
    select 1 from public.listings as listings
    where listings.id = listing_id and listings.status in ('active', 'reserved', 'sold')
  )
);

create policy "Sellers read their listing status history"
on public.listing_status_history for select to authenticated
using (
  exists (
    select 1 from public.listings as listings
    where listings.id = listing_id and listings.seller_id = (select auth.uid())
  )
);

create policy "AAL2 administrators read pending listing status history"
on public.listing_status_history for select to authenticated
using (
  (select auth.jwt() ->> 'aal') = 'aal2'
  and exists (
    select 1 from public.user_roles as roles
    where roles.user_id = (select auth.uid()) and roles.role = 'admin'
  )
  and exists (
    select 1 from public.listings as listings
    where listings.id = listing_id and listings.status = 'pending_review'
  )
);

revoke all on table public.listings from public, anon, authenticated, service_role;
revoke all on table public.listing_images from public, anon, authenticated, service_role;
revoke all on table public.listing_price_history from public, anon, authenticated, service_role;
revoke all on table public.listing_status_history from public, anon, authenticated, service_role;

grant select on table public.listings to anon, authenticated;
grant insert (
  category_id, title, description, brand, physical_condition, circularity_type,
  price_mxn_minor, weight_grams, municipality, state, delivery_options, is_price_negotiable
) on public.listings to authenticated;
grant update (
  category_id, title, description, brand, physical_condition, circularity_type,
  price_mxn_minor, weight_grams, municipality, state, delivery_options, is_price_negotiable
) on public.listings to authenticated;
grant select on table public.listing_images to anon, authenticated;
grant select on table public.listing_price_history to anon, authenticated;
grant select on table public.listing_status_history to authenticated;
grant all on table public.listings to service_role;
grant all on table public.listing_images to service_role;
grant all on table public.listing_price_history to service_role;
grant all on table public.listing_status_history to service_role;

create function public.transition_listing(
  p_listing_id uuid,
  p_action text,
  p_reason_code text default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_id uuid := auth.uid();
  v_listing public.listings%rowtype;
  v_is_admin boolean;
  v_new_status text;
  v_reason_code text;
begin
  if v_actor_id is null then
    raise exception using errcode = '28000', message = 'authentication required';
  end if;

  select listings.* into v_listing
  from public.listings as listings
  where listings.id = p_listing_id
  for update;

  if not found then
    raise exception using errcode = '42501', message = 'listing unavailable';
  end if;

  select exists (
    select 1 from public.user_roles as roles
    where roles.user_id = v_actor_id and roles.role = 'admin'
  ) and auth.jwt() ->> 'aal' = 'aal2'
  into v_is_admin;

  if p_action = 'submit_for_review'
    and v_listing.seller_id = v_actor_id
    and v_listing.status in ('draft', 'paused', 'rejected')
  then
    if not private.user_is_eligible_to_publish(v_actor_id) then
      raise exception using errcode = '42501', message = 'verified active account required';
    end if;
    if not exists (
      select 1 from public.categories as categories
      where categories.id = v_listing.category_id and categories.is_active
    ) then
      raise exception using errcode = '22023', message = 'active category required';
    end if;
    v_new_status := 'pending_review';
    v_reason_code := 'submitted_for_review';
  elsif p_action = 'pause'
    and v_listing.seller_id = v_actor_id
    and v_listing.status = 'active'
  then
    v_new_status := 'paused';
    v_reason_code := 'seller_paused';
  elsif p_action = 'archive'
    and v_listing.seller_id = v_actor_id
    and v_listing.status in ('draft', 'paused', 'rejected')
  then
    v_new_status := 'archived';
    v_reason_code := 'seller_archived';
  elsif p_action in ('approve', 'reject')
    and v_is_admin
    and v_listing.status = 'pending_review'
    and v_listing.seller_id <> v_actor_id
  then
    if p_action = 'approve' then
      if not private.user_is_eligible_to_publish(v_listing.seller_id) then
        raise exception using errcode = '42501', message = 'seller is no longer eligible';
      end if;
      v_new_status := 'active';
      v_reason_code := 'moderation_approved';
    else
      if p_reason_code is null
        or p_reason_code not in ('prohibited_item', 'incomplete_listing', 'image_policy', 'other')
      then
        raise exception using errcode = '22023', message = 'valid moderation reason required';
      end if;
      v_new_status := 'rejected';
      v_reason_code := p_reason_code;
    end if;
  else
    raise exception using errcode = '42501', message = 'listing transition not allowed';
  end if;

  perform pg_catalog.set_config('app.listing_status_reason', v_reason_code, true);
  update public.listings
  set status = v_new_status
  where id = p_listing_id;

  return v_new_status;
end;
$$;

revoke all on function public.transition_listing(uuid, text, text) from public, anon, authenticated, service_role;
grant execute on function public.transition_listing(uuid, text, text) to authenticated;

drop policy if exists "Users manage own listing image staging files" on storage.objects;

update storage.buckets
set file_size_limit = 4194304,
    allowed_mime_types = array['image/webp']::text[]
where id = 'listing-images';

create policy "Read only owned or visible listing images"
on storage.objects for select to anon, authenticated
using (
  bucket_id = 'listing-images'
  and (
    exists (
      select 1
      from public.listing_images as images
      join public.listings as listings on listings.id = images.listing_id
      where images.storage_path = objects.name
        and listings.status in ('active', 'reserved', 'sold')
    )
    or (
      (select auth.uid()) is not null
      and (storage.foldername(objects.name))[1] = (select auth.uid())::text
      and exists (
        select 1 from public.listings as listings
        where listings.id::text = (storage.foldername(objects.name))[2]
          and listings.seller_id = (select auth.uid())
      )
    )
  )
);

-- Binary writes and removals go through a server handler that authenticates
-- ownership and validates/re-encodes image bytes before using service_role.
