-- Use distinct typed RPCs for creates and edits. PostgREST's generated TypeScript
-- represents UUID arguments as strings and cannot express a nullable UUID input.

alter function public.admin_save_category(uuid, text, text, text, integer, boolean, uuid)
  set schema private;

revoke all on function private.admin_save_category(uuid, text, text, text, integer, boolean, uuid)
  from public, anon, authenticated, service_role;

create function public.admin_create_category(
  p_name text,
  p_slug text,
  p_description text,
  p_sort_order integer,
  p_is_active boolean,
  p_client_request_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.current_user_is_active_aal2_admin() then
    raise exception using errcode = '42501', message = 'administrator access required';
  end if;
  return private.admin_save_category(
    null, p_name, p_slug, p_description, p_sort_order, p_is_active, p_client_request_id
  );
end;
$$;

create function public.admin_update_category(
  p_category_id uuid,
  p_name text,
  p_slug text,
  p_description text,
  p_sort_order integer,
  p_is_active boolean,
  p_client_request_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.current_user_is_active_aal2_admin() then
    raise exception using errcode = '42501', message = 'administrator access required';
  end if;
  if p_category_id is null then
    raise exception using errcode = '22023', message = 'category id is required for an update';
  end if;
  return private.admin_save_category(
    p_category_id, p_name, p_slug, p_description, p_sort_order, p_is_active, p_client_request_id
  );
end;
$$;

revoke all on function public.admin_create_category(text, text, text, integer, boolean, uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.admin_create_category(text, text, text, integer, boolean, uuid)
  to authenticated;
revoke all on function public.admin_update_category(uuid, text, text, text, integer, boolean, uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.admin_update_category(uuid, text, text, text, integer, boolean, uuid)
  to authenticated;
