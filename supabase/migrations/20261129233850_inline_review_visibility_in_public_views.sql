-- Keep the public projection narrow without requiring API roles to execute a
-- private helper that accepts an arbitrary transaction UUID.
create or replace view public.public_profile_reviews with (security_barrier = true) as
select
  reviews.id,
  subject.username as subject_username,
  reviewer.username as reviewer_username,
  reviewer.display_name as reviewer_display_name,
  reviews.reviewer_role,
  reviews.subject_role as reviewed_as,
  reviews.rating,
  reviews.comment,
  reviews.created_at,
  reviews.response,
  reviews.response_at
from public.reviews as reviews
join public.profiles as subject on subject.id = reviews.subject_id
join public.profiles as reviewer on reviewer.id = reviews.reviewer_id
where reviews.status = 'active'
  and exists (
    select 1
    from public.transactions as transactions
    join lateral (
      select history.changed_at
      from public.transaction_status_history as history
      where history.transaction_id = transactions.id and history.new_status = 'completed'
      order by history.changed_at desc, history.id desc
      limit 1
    ) as completed on true
    where transactions.id = reviews.transaction_id
      and transactions.channel = 'internal'
      and transactions.status = 'completed'
      and (
        (select pg_catalog.count(*) from public.reviews as all_reviews where all_reviews.transaction_id = transactions.id) >= 2
        or pg_catalog.statement_timestamp() >= completed.changed_at + interval '14 days'
      )
  );

create or replace view public.public_profile_review_stats with (security_barrier = true) as
select
  subject.username as profile_username,
  reviews.subject_role as reviewed_as,
  pg_catalog.count(*)::bigint as review_count,
  pg_catalog.round(pg_catalog.avg(reviews.rating)::numeric, 2) as average_rating,
  pg_catalog.count(*) filter (where reviews.rating = 1)::bigint as one_star_count,
  pg_catalog.count(*) filter (where reviews.rating = 2)::bigint as two_star_count,
  pg_catalog.count(*) filter (where reviews.rating = 3)::bigint as three_star_count,
  pg_catalog.count(*) filter (where reviews.rating = 4)::bigint as four_star_count,
  pg_catalog.count(*) filter (where reviews.rating = 5)::bigint as five_star_count
from public.reviews as reviews
join public.profiles as subject on subject.id = reviews.subject_id
where reviews.status = 'active'
  and exists (
    select 1
    from public.transactions as transactions
    join lateral (
      select history.changed_at
      from public.transaction_status_history as history
      where history.transaction_id = transactions.id and history.new_status = 'completed'
      order by history.changed_at desc, history.id desc
      limit 1
    ) as completed on true
    where transactions.id = reviews.transaction_id
      and transactions.channel = 'internal'
      and transactions.status = 'completed'
      and (
        (select pg_catalog.count(*) from public.reviews as all_reviews where all_reviews.transaction_id = transactions.id) >= 2
        or pg_catalog.statement_timestamp() >= completed.changed_at + interval '14 days'
      )
  )
group by subject.username, reviews.subject_role;
