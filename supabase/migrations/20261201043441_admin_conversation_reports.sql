-- Fase 15: cola administrativa y resolución auditada de reportes de mensajes.

alter table public.conversation_reports
  add column resolution_code text,
  add column reviewed_by uuid references auth.users (id) on delete set null,
  add column reviewed_at timestamptz,
  add constraint conversation_reports_resolution_code_check
    check (resolution_code is null or resolution_code in ('reviewed', 'action_taken', 'dismissed')),
  add constraint conversation_reports_resolution_shape_check
    check (
      (status = 'open' and resolution_code is null and reviewed_by is null and reviewed_at is null)
      or (status in ('reviewed', 'action_taken', 'dismissed')
        and resolution_code = status and reviewed_by is not null and reviewed_at is not null)
    );

create table private.conversation_report_moderation_events (
  id bigint generated always as identity primary key,
  report_id uuid not null references public.conversation_reports (id) on delete restrict,
  moderator_id uuid references auth.users (id) on delete set null,
  previous_status text not null check (previous_status = 'open'),
  new_status text not null check (new_status in ('reviewed', 'action_taken', 'dismissed')),
  created_at timestamptz not null default pg_catalog.statement_timestamp()
);

alter table private.conversation_report_moderation_events enable row level security;
revoke all on table private.conversation_report_moderation_events from public, anon, authenticated, service_role;
create index conversation_report_moderation_events_report_idx
  on private.conversation_report_moderation_events (report_id, created_at, id);

create function private.reject_conversation_report_moderation_event_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception using errcode = '42501', message = 'conversation report moderation events are append-only';
end;
$$;

revoke all on function private.reject_conversation_report_moderation_event_mutation()
  from public, anon, authenticated, service_role;
create trigger conversation_report_moderation_events_append_only
before update or delete on private.conversation_report_moderation_events
for each row execute function private.reject_conversation_report_moderation_event_mutation();

create function public.admin_open_conversation_reports()
returns table (
  report_id uuid,
  conversation_id uuid,
  reported_message_id uuid,
  reason_code text,
  details text,
  created_at timestamptz,
  reporter_username text,
  reported_username text,
  listing_title text,
  message_body text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
begin
  if not private.current_user_has_active_aal2_admin_permission('moderation') then
    raise exception using errcode = '42501', message = 'administrator with aal2 moderation permission required';
  end if;

  return query
  select reports.id,
    reports.conversation_id,
    reports.reported_message_id,
    reports.reason_code,
    reports.details,
    reports.created_at,
    reporter.username,
    reported.username,
    conversations.listing_title_snapshot,
    messages.body
  from public.conversation_reports as reports
  join public.profiles as reporter on reporter.id = reports.reporter_id
  join public.profiles as reported on reported.id = reports.reported_user_id
  join public.conversations as conversations on conversations.id = reports.conversation_id
  left join public.messages as messages
    on messages.id = reports.reported_message_id
    and messages.conversation_id = reports.conversation_id
  where reports.status = 'open'
    and reports.reporter_id is distinct from v_user_id
    and reports.reported_user_id is distinct from v_user_id
  order by reports.created_at asc, reports.id asc
  limit 100;
end;
$$;

revoke all on function public.admin_open_conversation_reports() from public, anon, authenticated, service_role;
grant execute on function public.admin_open_conversation_reports() to authenticated;

create function public.moderate_conversation_report(p_report_id uuid, p_resolution_code text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_report public.conversation_reports%rowtype;
begin
  if not private.current_user_has_active_aal2_admin_permission('moderation') then
    raise exception using errcode = '42501', message = 'administrator with aal2 moderation permission required';
  end if;
  if p_resolution_code is null or p_resolution_code not in ('reviewed', 'action_taken', 'dismissed') then
    raise exception using errcode = '22023', message = 'invalid resolution';
  end if;

  select reports.* into v_report
  from public.conversation_reports as reports
  where reports.id = p_report_id
    and reports.reporter_id is distinct from v_user_id
    and reports.reported_user_id is distinct from v_user_id
  for update;
  if not found or v_report.status <> 'open' then
    raise exception using errcode = '22023', message = 'report is no longer open or available';
  end if;

  update public.conversation_reports
  set status = p_resolution_code,
      resolution_code = p_resolution_code,
      reviewed_by = v_user_id,
      reviewed_at = pg_catalog.statement_timestamp()
  where id = p_report_id;

  insert into private.conversation_report_moderation_events (
    report_id, moderator_id, previous_status, new_status
  ) values (p_report_id, v_user_id, v_report.status, p_resolution_code);
  return true;
end;
$$;

revoke all on function public.moderate_conversation_report(uuid, text) from public, anon, authenticated, service_role;
grant execute on function public.moderate_conversation_report(uuid, text) to authenticated;
