-- Fix the escaped file extension in the path constraint without rewriting the
-- already-applied Fase 07 migration.

alter table public.listing_images
  drop constraint listing_images_storage_path_format;

alter table public.listing_images
  add constraint listing_images_storage_path_format check (
    storage_path ~ (
      '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/'
      || listing_id::text
      || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$'
    )
  );
