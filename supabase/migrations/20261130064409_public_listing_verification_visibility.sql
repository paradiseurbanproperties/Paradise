-- Keep the public helper's answer scoped to listings that the public catalog
-- can actually expose. A guessed/known UUID for an active listing in a retired
-- category must not reveal the seller's identity-verification state.
create or replace function public.is_public_listing_seller_verified(p_listing_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select requests.status = 'approved'
    from public.listings as listings
    join public.categories as categories on categories.id = listings.category_id
    join public.verification_requests as requests on requests.user_id = listings.seller_id
    where listings.id = p_listing_id
      and listings.status = 'active'
      and categories.is_active
    order by requests.created_at desc, requests.id desc
    limit 1
  ), false);
$$;

comment on function public.is_public_listing_seller_verified(uuid) is
  'Returns the public verification badge only when the referenced listing is active and belongs to an active public category.';
