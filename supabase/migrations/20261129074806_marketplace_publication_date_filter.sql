-- Support the global active feed and publication-date range filters.
create index listings_active_created_at_idx
  on public.listings (created_at desc, id)
  where status = 'active';
