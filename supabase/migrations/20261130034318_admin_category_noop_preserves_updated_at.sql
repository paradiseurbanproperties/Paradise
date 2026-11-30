-- Preserve a true no-op: do not fire the categories updated_at trigger unless
-- one of the public catalog values changes.

create or replace function private.admin_save_category(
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
declare
  v_actor_user_id uuid := (select auth.uid());
  v_request private.admin_category_change_requests%rowtype;
  v_category public.categories%rowtype;
  v_previous_values jsonb;
  v_new_values jsonb;
  v_request_payload jsonb;
  v_action text;
  v_changed boolean;
begin
  if not private.current_user_is_active_aal2_admin() then
    raise exception using errcode = '42501', message = 'administrator access required';
  end if;
  if p_client_request_id is null or p_is_active is null
    or p_name is null or pg_catalog.char_length(pg_catalog.btrim(p_name)) not between 1 and 80
    or p_slug is null or p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$'
    or p_description is null or pg_catalog.char_length(p_description) > 500
    or p_sort_order is null or p_sort_order not between 0 and 32767
  then
    raise exception using errcode = '22023', message = 'invalid category configuration';
  end if;

  p_name := pg_catalog.btrim(p_name);
  p_slug := pg_catalog.btrim(p_slug);
  p_description := pg_catalog.btrim(p_description);
  v_request_payload := pg_catalog.jsonb_build_object(
    'categoryId', p_category_id,
    'name', p_name,
    'slug', p_slug,
    'description', p_description,
    'sortOrder', p_sort_order,
    'isActive', p_is_active
  );

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_client_request_id::text, 0));
  select requests.* into v_request
  from private.admin_category_change_requests as requests
  where requests.request_id = p_client_request_id;
  if found then
    if v_request.actor_user_id <> v_actor_user_id or v_request.request_payload <> v_request_payload then
      raise exception using errcode = '22023', message = 'category request id was already used';
    end if;
    return pg_catalog.jsonb_build_object(
      'changed', v_request.changed,
      'categoryId', v_request.category_id::text
    );
  end if;

  if p_category_id is null then
    if (select pg_catalog.count(*) from public.categories) >= 100 then
      raise exception using errcode = '54000', message = 'category limit reached';
    end if;
    insert into public.categories (name, slug, description, sort_order, is_active)
    values (p_name, p_slug, p_description, p_sort_order, p_is_active)
    returning * into v_category;
    v_action := 'created';
    v_previous_values := null;
  else
    select categories.* into v_category
    from public.categories as categories
    where categories.id = p_category_id
    for update;
    if not found then
      raise exception using errcode = 'P0002', message = 'category not found';
    end if;

    v_previous_values := pg_catalog.jsonb_build_object(
      'name', v_category.name,
      'slug', v_category.slug,
      'description', v_category.description,
      'sortOrder', v_category.sort_order,
      'isActive', v_category.is_active
    );
    v_new_values := pg_catalog.jsonb_build_object(
      'name', p_name,
      'slug', p_slug,
      'description', p_description,
      'sortOrder', p_sort_order,
      'isActive', p_is_active
    );
    if v_previous_values = v_new_values then
      insert into private.admin_category_change_requests (
        request_id, actor_user_id, category_id, request_payload, changed
      ) values (
        p_client_request_id, v_actor_user_id, v_category.id, v_request_payload, false
      );
      return pg_catalog.jsonb_build_object(
        'changed', false,
        'categoryId', v_category.id::text
      );
    end if;

    if v_category.is_active and not p_is_active and exists (
      select 1 from public.listings as listings
      where listings.category_id = v_category.id
        and listings.status in ('active', 'pending_review', 'reserved')
    ) then
      raise exception using errcode = '55000', message = 'category still has visible or reserved listings';
    end if;

    update public.categories as categories
    set name = p_name,
        slug = p_slug,
        description = p_description,
        sort_order = p_sort_order,
        is_active = p_is_active
    where categories.id = v_category.id
    returning * into v_category;

    v_action := case
      when (v_previous_values ->> 'isActive')::boolean <> p_is_active
        then case when p_is_active then 'activated' else 'deactivated' end
      else 'updated'
    end;
  end if;

  v_new_values := pg_catalog.jsonb_build_object(
    'name', v_category.name,
    'slug', v_category.slug,
    'description', v_category.description,
    'sortOrder', v_category.sort_order,
    'isActive', v_category.is_active
  );
  v_changed := v_previous_values is null or v_previous_values <> v_new_values;

  insert into private.admin_category_change_requests (
    request_id, actor_user_id, category_id, request_payload, changed
  ) values (
    p_client_request_id, v_actor_user_id, v_category.id, v_request_payload, v_changed
  );

  if v_changed then
    insert into private.admin_category_audit_events (
      actor_user_id, category_id, request_id, action_code, previous_values, new_values
    ) values (
      v_actor_user_id, v_category.id, p_client_request_id, v_action, v_previous_values, v_new_values
    );
  end if;

  return pg_catalog.jsonb_build_object(
    'changed', v_changed,
    'categoryId', v_category.id::text
  );
end;
$$;

revoke all on function private.admin_save_category(uuid, text, text, text, integer, boolean, uuid)
  from public, anon, authenticated, service_role;
