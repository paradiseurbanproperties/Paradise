-- Fase 13/14: catálogo ambiental versionado y de revisión independiente.
-- No se cargan factores de demostración ni valores científicos por defecto.

create table private.environmental_factor_versions (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories (id) on delete restrict,
  indicator_code text not null check (indicator_code in (
    'avoided_waste_kg',
    'avoided_co2e_kg',
    'water_saved_l',
    'recovered_material_kg'
  )),
  version integer not null check (version > 0),
  factor_value numeric(14,8) not null check (factor_value between 0 and 999999.99999999),
  unit text not null,
  uncertainty_percent numeric(7,4) not null check (uncertainty_percent between 0 and 100),
  uncertainty_basis text not null check (char_length(btrim(uncertainty_basis)) between 10 and 1000),
  source_title text not null check (char_length(btrim(source_title)) between 3 and 240),
  source_url text not null check (source_url ~ '^https://[^[:space:]]+$'),
  source_accessed_at date not null default current_date,
  methodology text not null check (char_length(btrim(methodology)) between 20 and 4000),
  scope_description text not null check (char_length(btrim(scope_description)) between 10 and 2000),
  valid_from date not null,
  valid_to date,
  submitted_by uuid not null references auth.users (id) on delete restrict,
  submitted_at timestamptz not null default pg_catalog.statement_timestamp(),
  constraint environmental_factor_unit_by_indicator check (
    (indicator_code = 'avoided_waste_kg' and unit = 'kg/item')
    or (indicator_code = 'avoided_co2e_kg' and unit = 'kgCO2e/item')
    or (indicator_code = 'water_saved_l' and unit = 'L/item')
    or (indicator_code = 'recovered_material_kg' and unit = 'kg/item')
  ),
  constraint environmental_factor_validity_order check (valid_to is null or valid_to >= valid_from),
  constraint environmental_factor_version_unique unique (category_id, indicator_code, version),
  constraint environmental_factor_version_identity unique (id, category_id, indicator_code)
);

create index environmental_factor_category_indicator_version_idx
  on private.environmental_factor_versions (category_id, indicator_code, version desc);
create index environmental_factor_submitted_idx
  on private.environmental_factor_versions (submitted_by, submitted_at desc);

create table private.environmental_factor_states (
  factor_id uuid primary key references private.environmental_factor_versions (id) on delete restrict,
  status text not null check (status in ('pending_review', 'active', 'rejected', 'retired', 'superseded')),
  reviewed_by uuid references auth.users (id) on delete restrict,
  reviewed_at timestamptz,
  review_reason_code text,
  constraint environmental_factor_state_review_shape check (
    (status = 'pending_review' and reviewed_by is null and reviewed_at is null and review_reason_code is null)
    or (status <> 'pending_review' and reviewed_by is not null and reviewed_at is not null and review_reason_code is not null)
  )
);

create index environmental_factor_state_status_idx
  on private.environmental_factor_states (status, factor_id);

create table private.environmental_factor_active (
  category_id uuid not null references public.categories (id) on delete restrict,
  indicator_code text not null check (indicator_code in (
    'avoided_waste_kg',
    'avoided_co2e_kg',
    'water_saved_l',
    'recovered_material_kg'
  )),
  factor_id uuid not null unique,
  activated_by uuid not null references auth.users (id) on delete restrict,
  activated_at timestamptz not null default pg_catalog.statement_timestamp(),
  primary key (category_id, indicator_code),
  constraint environmental_factor_active_factor_match
    foreign key (factor_id, category_id, indicator_code)
    references private.environmental_factor_versions (id, category_id, indicator_code)
    on delete restrict
);
create index environmental_factor_active_actor_idx
  on private.environmental_factor_active (activated_by, activated_at desc);

create table private.environmental_factor_change_requests (
  request_id uuid primary key,
  actor_user_id uuid not null references auth.users (id) on delete restrict,
  request_kind text not null check (request_kind in ('submit', 'review')),
  request_payload jsonb not null check (pg_catalog.jsonb_typeof(request_payload) = 'object'),
  response jsonb not null check (pg_catalog.jsonb_typeof(response) = 'object'),
  created_at timestamptz not null default pg_catalog.statement_timestamp()
);

create table private.environmental_factor_audit_events (
  id bigint generated always as identity primary key,
  factor_id uuid not null references private.environmental_factor_versions (id) on delete restrict,
  actor_user_id uuid not null references auth.users (id) on delete restrict,
  request_id uuid not null references private.environmental_factor_change_requests (request_id) on delete restrict,
  action_code text not null check (action_code in ('submitted', 'approved', 'rejected', 'retired', 'superseded')),
  previous_status text check (previous_status is null or previous_status in ('pending_review', 'active', 'rejected', 'retired', 'superseded')),
  new_status text not null check (new_status in ('pending_review', 'active', 'rejected', 'retired', 'superseded')),
  reason_code text,
  created_at timestamptz not null default pg_catalog.statement_timestamp(),
  constraint environmental_factor_event_shape check (
    (action_code = 'submitted' and previous_status is null and new_status = 'pending_review' and reason_code is null)
    or (action_code = 'approved' and previous_status = 'pending_review' and new_status = 'active' and reason_code = 'methodology_reviewed')
    or (action_code = 'rejected' and previous_status = 'pending_review' and new_status = 'rejected' and reason_code in ('source_unverified', 'methodology_incomplete', 'scope_not_applicable'))
    or (action_code = 'retired' and previous_status = 'active' and new_status = 'retired' and reason_code in ('source_superseded', 'methodology_outdated', 'administrative_correction'))
    or (action_code = 'superseded' and previous_status = 'active' and new_status = 'superseded' and reason_code = 'superseded_by_approved_version')
  )
);
create index environmental_factor_audit_timeline_idx
  on private.environmental_factor_audit_events (created_at desc, id desc);
create index environmental_factor_audit_factor_idx
  on private.environmental_factor_audit_events (factor_id, created_at desc, id desc);

alter table private.environmental_factor_versions enable row level security;
alter table private.environmental_factor_states enable row level security;
alter table private.environmental_factor_active enable row level security;
alter table private.environmental_factor_change_requests enable row level security;
alter table private.environmental_factor_audit_events enable row level security;
revoke all on table private.environmental_factor_versions,
  private.environmental_factor_states,
  private.environmental_factor_active,
  private.environmental_factor_change_requests,
  private.environmental_factor_audit_events
  from public, anon, authenticated, service_role;
revoke all on sequence private.environmental_factor_audit_events_id_seq
  from public, anon, authenticated, service_role;

create function private.prevent_environmental_factor_history_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception using errcode = '55000', message = 'environmental factor history is immutable';
end;
$$;
revoke all on function private.prevent_environmental_factor_history_mutation()
  from public, anon, authenticated, service_role;

create trigger environmental_factor_versions_immutable
before update or delete on private.environmental_factor_versions
for each row execute function private.prevent_environmental_factor_history_mutation();
create trigger environmental_factor_requests_immutable
before update or delete on private.environmental_factor_change_requests
for each row execute function private.prevent_environmental_factor_history_mutation();
create trigger environmental_factor_audit_immutable
before update or delete on private.environmental_factor_audit_events
for each row execute function private.prevent_environmental_factor_history_mutation();

create function public.admin_list_environmental_factor_catalog()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.current_user_is_active_aal2_admin() then
    raise exception using errcode = '42501', message = 'administrator access required';
  end if;

  return pg_catalog.jsonb_build_object(
    'categories', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'id', categories.id::text,
        'name', categories.name
      ) order by categories.sort_order, categories.name, categories.id)
      from public.categories as categories
      where categories.is_active
    ), '[]'::jsonb),
    'factors', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'id', factors.id::text,
        'categoryId', factors.category_id::text,
        'categoryName', categories.name,
        'indicatorCode', factors.indicator_code,
        'version', factors.version,
        'factorValue', factors.factor_value::text,
        'unit', factors.unit,
        'uncertaintyPercent', factors.uncertainty_percent::text,
        'uncertaintyBasis', factors.uncertainty_basis,
        'sourceTitle', factors.source_title,
        'sourceUrl', factors.source_url,
        'sourceAccessedAt', factors.source_accessed_at,
        'methodology', factors.methodology,
        'scopeDescription', factors.scope_description,
        'validFrom', factors.valid_from,
        'validTo', factors.valid_to,
        'submittedByUsername', submitter.username,
        'reviewedByUsername', reviewer.username,
        'submittedAt', factors.submitted_at,
        'reviewedAt', states.reviewed_at,
        'status', states.status,
        'reviewReasonCode', states.review_reason_code,
        'canReview', factors.submitted_by <> (select auth.uid())
      ) order by factors.submitted_at desc, factors.id desc)
      from (
        select versions.*
        from private.environmental_factor_versions as versions
        order by versions.submitted_at desc, versions.id desc
        limit 200
      ) as factors
      join public.categories as categories on categories.id = factors.category_id
      join private.environmental_factor_states as states on states.factor_id = factors.id
      left join public.profiles as submitter on submitter.id = factors.submitted_by
      left join public.profiles as reviewer on reviewer.id = states.reviewed_by
    ), '[]'::jsonb),
    'recentEvents', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'eventId', events.id::text,
        'factorId', events.factor_id::text,
        'categoryName', categories.name,
        'indicatorCode', factors.indicator_code,
        'version', factors.version,
        'actorUsername', actors.username,
        'action', events.action_code,
        'previousStatus', events.previous_status,
        'newStatus', events.new_status,
        'reasonCode', events.reason_code,
        'createdAt', events.created_at
      ) order by events.created_at desc, events.id desc)
      from (
        select audit.*
        from private.environmental_factor_audit_events as audit
        order by audit.created_at desc, audit.id desc
        limit 100
      ) as events
      join private.environmental_factor_versions as factors on factors.id = events.factor_id
      join public.categories as categories on categories.id = factors.category_id
      left join public.profiles as actors on actors.id = events.actor_user_id
    ), '[]'::jsonb)
  );
end;
$$;
revoke all on function public.admin_list_environmental_factor_catalog()
  from public, anon, authenticated, service_role;
grant execute on function public.admin_list_environmental_factor_catalog() to authenticated;

create function public.admin_submit_environmental_factor(
  p_category_id uuid,
  p_indicator_code text,
  p_factor_value numeric,
  p_unit text,
  p_uncertainty_percent numeric,
  p_uncertainty_basis text,
  p_source_title text,
  p_source_url text,
  p_methodology text,
  p_scope_description text,
  p_valid_from date,
  p_valid_to date,
  p_client_request_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_request private.environmental_factor_change_requests%rowtype;
  v_payload jsonb;
  v_factor_id uuid;
  v_version integer;
  v_response jsonb;
begin
  if not private.current_user_is_active_aal2_admin() then
    raise exception using errcode = '42501', message = 'administrator access required';
  end if;

  p_uncertainty_basis := pg_catalog.btrim(p_uncertainty_basis);
  p_source_title := pg_catalog.btrim(p_source_title);
  p_source_url := pg_catalog.btrim(p_source_url);
  p_methodology := pg_catalog.btrim(p_methodology);
  p_scope_description := pg_catalog.btrim(p_scope_description);

  if p_client_request_id is null or p_category_id is null
    or p_indicator_code is null
    or p_indicator_code not in ('avoided_waste_kg', 'avoided_co2e_kg', 'water_saved_l', 'recovered_material_kg')
    or p_factor_value is null or p_factor_value < 0 or p_factor_value > 999999.99999999
    or p_factor_value <> pg_catalog.round(p_factor_value, 8)
    or p_unit is null
    or p_uncertainty_percent is null or p_uncertainty_percent not between 0 and 100
    or p_uncertainty_percent <> pg_catalog.round(p_uncertainty_percent, 4)
    or p_uncertainty_basis is null or pg_catalog.char_length(p_uncertainty_basis) not between 10 and 1000
    or p_source_title is null or pg_catalog.char_length(p_source_title) not between 3 and 240
    or p_source_url is null or p_source_url !~ '^https://[^[:space:]]+$'
    or p_methodology is null or pg_catalog.char_length(p_methodology) not between 20 and 4000
    or p_scope_description is null or pg_catalog.char_length(p_scope_description) not between 10 and 2000
    or p_valid_from is null or (p_valid_to is not null and p_valid_to < p_valid_from)
  then
    raise exception using errcode = '22023', message = 'invalid environmental factor';
  end if;

  if (p_indicator_code = 'avoided_waste_kg' and p_unit <> 'kg/item')
    or (p_indicator_code = 'avoided_co2e_kg' and p_unit <> 'kgCO2e/item')
    or (p_indicator_code = 'water_saved_l' and p_unit <> 'L/item')
    or (p_indicator_code = 'recovered_material_kg' and p_unit <> 'kg/item')
  then
    raise exception using errcode = '22023', message = 'unit does not match environmental indicator';
  end if;

  v_payload := pg_catalog.jsonb_build_object(
    'categoryId', p_category_id,
    'indicatorCode', p_indicator_code,
    'factorValue', p_factor_value,
    'unit', p_unit,
    'uncertaintyPercent', p_uncertainty_percent,
    'uncertaintyBasis', p_uncertainty_basis,
    'sourceTitle', p_source_title,
    'sourceUrl', p_source_url,
    'methodology', p_methodology,
    'scopeDescription', p_scope_description,
    'validFrom', p_valid_from,
    'validTo', p_valid_to
  );

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('environmental-factor-request:' || p_client_request_id::text, 0)
  );
  select requests.* into v_request
  from private.environmental_factor_change_requests as requests
  where requests.request_id = p_client_request_id;
  if found then
    if v_request.actor_user_id <> v_actor or v_request.request_kind <> 'submit'
      or v_request.request_payload <> v_payload
    then
      raise exception using errcode = '22023', message = 'request id was already used with another payload';
    end if;
    return v_request.response;
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('environmental-factor-version:' || p_category_id::text || ':' || p_indicator_code, 0)
  );
  perform 1
  from public.categories as categories
  where categories.id = p_category_id and categories.is_active
  for share;
  if not found then
    raise exception using errcode = '22023', message = 'active category required';
  end if;

  select coalesce(pg_catalog.max(factors.version), 0) + 1 into v_version
  from private.environmental_factor_versions as factors
  where factors.category_id = p_category_id and factors.indicator_code = p_indicator_code;

  insert into private.environmental_factor_versions (
    category_id, indicator_code, version, factor_value, unit,
    uncertainty_percent, uncertainty_basis, source_title, source_url,
    methodology, scope_description, valid_from, valid_to, submitted_by
  ) values (
    p_category_id, p_indicator_code, v_version, p_factor_value, p_unit,
    p_uncertainty_percent, p_uncertainty_basis, p_source_title, p_source_url,
    p_methodology, p_scope_description, p_valid_from, p_valid_to, v_actor
  ) returning id into v_factor_id;

  insert into private.environmental_factor_states (factor_id, status)
  values (v_factor_id, 'pending_review');

  v_response := pg_catalog.jsonb_build_object(
    'factorId', v_factor_id::text,
    'version', v_version,
    'status', 'pending_review'
  );
  insert into private.environmental_factor_change_requests (
    request_id, actor_user_id, request_kind, request_payload, response
  ) values (
    p_client_request_id, v_actor, 'submit', v_payload, v_response
  );
  insert into private.environmental_factor_audit_events (
    factor_id, actor_user_id, request_id, action_code, previous_status, new_status
  ) values (
    v_factor_id, v_actor, p_client_request_id, 'submitted', null, 'pending_review'
  );
  return v_response;
end;
$$;
revoke all on function public.admin_submit_environmental_factor(uuid, text, numeric, text, numeric, text, text, text, text, text, date, date, uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.admin_submit_environmental_factor(uuid, text, numeric, text, numeric, text, text, text, text, text, date, date, uuid)
  to authenticated;

create function public.admin_review_environmental_factor(
  p_factor_id uuid,
  p_decision text,
  p_reason_code text,
  p_client_request_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_factor private.environmental_factor_versions%rowtype;
  v_state private.environmental_factor_states%rowtype;
  v_request private.environmental_factor_change_requests%rowtype;
  v_previous_factor_id uuid;
  v_payload jsonb;
  v_response jsonb;
  v_now timestamptz := pg_catalog.statement_timestamp();
begin
  if not private.current_user_is_active_aal2_admin() then
    raise exception using errcode = '42501', message = 'administrator access required';
  end if;
  if p_factor_id is null or p_client_request_id is null or p_decision is null
    or p_decision not in ('approve', 'reject', 'retire')
    or p_reason_code is null
    or (p_decision = 'approve' and p_reason_code <> 'methodology_reviewed')
    or (p_decision = 'reject' and p_reason_code not in ('source_unverified', 'methodology_incomplete', 'scope_not_applicable'))
    or (p_decision = 'retire' and p_reason_code not in ('source_superseded', 'methodology_outdated', 'administrative_correction'))
  then
    raise exception using errcode = '22023', message = 'invalid environmental factor review';
  end if;

  v_payload := pg_catalog.jsonb_build_object(
    'factorId', p_factor_id,
    'decision', p_decision,
    'reasonCode', p_reason_code
  );
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('environmental-factor-request:' || p_client_request_id::text, 0)
  );
  select requests.* into v_request
  from private.environmental_factor_change_requests as requests
  where requests.request_id = p_client_request_id;
  if found then
    if v_request.actor_user_id <> v_actor or v_request.request_kind <> 'review'
      or v_request.request_payload <> v_payload
    then
      raise exception using errcode = '22023', message = 'request id was already used with another payload';
    end if;
    return v_request.response;
  end if;

  select factors.* into v_factor
  from private.environmental_factor_versions as factors
  where factors.id = p_factor_id
  for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'environmental factor not found';
  end if;
  select states.* into v_state
  from private.environmental_factor_states as states
  where states.factor_id = p_factor_id
  for update;
  if not found then
    raise exception using errcode = '55000', message = 'environmental factor state unavailable';
  end if;

  if p_decision in ('approve', 'reject') then
    if v_state.status <> 'pending_review' then
      raise exception using errcode = '55000', message = 'pending review required';
    end if;
    if v_factor.submitted_by = v_actor then
      raise exception using errcode = '42501', message = 'independent factor review required';
    end if;
  else
    if v_state.status <> 'active' then
      raise exception using errcode = '55000', message = 'active factor required';
    end if;
  end if;

  v_response := pg_catalog.jsonb_build_object(
    'factorId', p_factor_id::text,
    'status', case p_decision when 'approve' then 'active' when 'reject' then 'rejected' else 'retired' end
  );
  insert into private.environmental_factor_change_requests (
    request_id, actor_user_id, request_kind, request_payload, response
  ) values (
    p_client_request_id, v_actor, 'review', v_payload, v_response
  );

  if p_decision = 'approve' then
    select active.factor_id into v_previous_factor_id
    from private.environmental_factor_active as active
    where active.category_id = v_factor.category_id
      and active.indicator_code = v_factor.indicator_code
    for update;

    if found then
      update private.environmental_factor_states as states
      set status = 'superseded', reviewed_by = v_actor, reviewed_at = v_now,
          review_reason_code = 'superseded_by_approved_version'
      where states.factor_id = v_previous_factor_id;
      delete from private.environmental_factor_active as active
      where active.category_id = v_factor.category_id
        and active.indicator_code = v_factor.indicator_code;
      insert into private.environmental_factor_audit_events (
        factor_id, actor_user_id, request_id, action_code, previous_status, new_status, reason_code
      ) values (
        v_previous_factor_id, v_actor, p_client_request_id,
        'superseded', 'active', 'superseded', 'superseded_by_approved_version'
      );
    end if;

    update private.environmental_factor_states as states
    set status = 'active', reviewed_by = v_actor, reviewed_at = v_now,
        review_reason_code = p_reason_code
    where states.factor_id = p_factor_id;
    insert into private.environmental_factor_active (
      category_id, indicator_code, factor_id, activated_by, activated_at
    ) values (
      v_factor.category_id, v_factor.indicator_code, p_factor_id, v_actor, v_now
    );
  elsif p_decision = 'reject' then
    update private.environmental_factor_states as states
    set status = 'rejected', reviewed_by = v_actor, reviewed_at = v_now,
        review_reason_code = p_reason_code
    where states.factor_id = p_factor_id;
  else
    delete from private.environmental_factor_active as active
    where active.category_id = v_factor.category_id
      and active.indicator_code = v_factor.indicator_code
      and active.factor_id = p_factor_id;
    if not found then
      raise exception using errcode = '55000', message = 'active factor mapping unavailable';
    end if;
    update private.environmental_factor_states as states
    set status = 'retired', reviewed_by = v_actor, reviewed_at = v_now,
        review_reason_code = p_reason_code
    where states.factor_id = p_factor_id;
  end if;

  insert into private.environmental_factor_audit_events (
    factor_id, actor_user_id, request_id, action_code, previous_status, new_status, reason_code
  ) values (
    p_factor_id, v_actor, p_client_request_id,
    case p_decision when 'approve' then 'approved' when 'reject' then 'rejected' else 'retired' end,
    v_state.status,
    case p_decision when 'approve' then 'active' when 'reject' then 'rejected' else 'retired' end,
    p_reason_code
  );

  return v_response;
end;
$$;
revoke all on function public.admin_review_environmental_factor(uuid, text, text, uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.admin_review_environmental_factor(uuid, text, text, uuid)
  to authenticated;
