-- Export only reviews authored by the current user without granting direct
-- SELECT on the review table or changing delayed public visibility.
create function public.get_my_reviews_for_export(p_offset integer default 0, p_limit integer default 500)
returns setof public.reviews
language sql
stable
security definer
set search_path = ''
as $$
  select reviews.*
  from public.reviews as reviews
  where reviews.reviewer_id = (select auth.uid())
    and p_offset between 0 and 5000
    and p_limit between 1 and 500
  order by reviews.id
  offset p_offset limit p_limit;
$$;

revoke all on function public.get_my_reviews_for_export(integer, integer) from public, anon, authenticated, service_role;
grant execute on function public.get_my_reviews_for_export(integer, integer) to authenticated;
