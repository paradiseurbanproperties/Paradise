create policy "AAL2 moderators read pending listing image objects"
on storage.objects for select to authenticated
using (
  bucket_id = 'listing-images'
  and (select auth.jwt() ->> 'aal') = 'aal2'
  and exists (
    select 1 from public.user_roles as roles
    where roles.user_id = (select auth.uid()) and roles.role = 'admin'
  )
  and exists (
    select 1
    from public.listing_images as images
    join public.listings as listings on listings.id = images.listing_id
    where images.storage_path = objects.name
      and listings.status = 'pending_review'
  )
);
