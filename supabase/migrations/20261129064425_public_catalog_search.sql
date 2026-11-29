-- Fase 08: public, RLS-respecting listing discovery and indexed Spanish search.

alter table public.listings
  add column search_document tsvector generated always as (
    setweight(to_tsvector('spanish', coalesce(title, '')), 'A')
    || setweight(to_tsvector('spanish', coalesce(description, '')), 'B')
  ) stored;

create index listings_active_search_document_idx
  on public.listings using gin (search_document)
  where status = 'active';

create function public.is_public_listing_seller_verified(p_listing_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select requests.status = 'approved'
    from public.listings as listings
    join public.verification_requests as requests on requests.user_id = listings.seller_id
    where listings.id = p_listing_id
      and listings.status = 'active'
    order by requests.created_at desc, requests.id desc
    limit 1
  ), false);
$$;

revoke all on function public.is_public_listing_seller_verified(uuid) from public, anon, authenticated, service_role;
grant execute on function public.is_public_listing_seller_verified(uuid) to anon, authenticated;
grant execute on function public.is_public_listing_seller_verified(uuid) to service_role;

create view public.marketplace_listings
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
  primary_image.height as primary_image_height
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
