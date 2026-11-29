create or replace function public.finish_verification_document_purge(p_document_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_request_id uuid;
  v_object_path text;
begin
  select documents.request_id, documents.object_path
  into v_request_id, v_object_path
  from public.verification_documents as documents
  where documents.id = p_document_id
  for update;

  if v_request_id is null then
    return false;
  end if;

  -- Storage removes bytes through its API; keep metadata if the object still exists.
  if exists (
    select 1 from storage.objects as objects
    where objects.bucket_id = 'identity-documents'
      and objects.name = v_object_path
  ) then
    return false;
  end if;

  insert into public.verification_document_access_events (
    request_id, document_id, event_type
  ) values (
    v_request_id, p_document_id, 'purged'
  );

  delete from public.verification_documents where id = p_document_id;
  update public.verification_requests
  set status = 'expired', closed_at = pg_catalog.now(), reviewed_at = pg_catalog.now()
  where id = v_request_id and status = 'pending_review';

  return true;
end;
$$;

revoke all on function public.finish_verification_document_purge(uuid) from public, anon, authenticated;
grant execute on function public.finish_verification_document_purge(uuid) to service_role;
