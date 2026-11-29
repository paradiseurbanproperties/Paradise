begin;

create extension if not exists pgtap with schema extensions;
select plan(4);

select ok(pg_catalog.to_regclass('public.listings_active_created_at_idx') is not null,
  'the active feed has an index for publication date');

select ok((
  select index_row.indisvalid and index_row.indisready
  from pg_catalog.pg_index as index_row
  where index_row.indexrelid = 'public.listings_active_created_at_idx'::regclass
), 'the publication-date index is valid and ready');

select ok((
  select pg_catalog.pg_get_indexdef(index_row.indexrelid) like '%(created_at DESC, id)%'
  from pg_catalog.pg_index as index_row
  where index_row.indexrelid = 'public.listings_active_created_at_idx'::regclass
), 'the index supports the catalog date order and deterministic listing tie-break');

select ok((
  select index_row.indpred is not null
    and pg_catalog.pg_get_indexdef(index_row.indexrelid) like '%WHERE (status = ''active''::text)%'
  from pg_catalog.pg_index as index_row
  where index_row.indexrelid = 'public.listings_active_created_at_idx'::regclass
), 'the index contains active publications only');

select * from finish();
rollback;
