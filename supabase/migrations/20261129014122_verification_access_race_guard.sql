-- Close a narrow race where a review finishes while a proxy read is in flight.

alter table public.verification_document_access_events
  drop constraint verification_document_access_events_reason_code_check;
alter table public.verification_document_access_events
  add constraint verification_document_access_events_reason_code_check
  check (reason_code is null or reason_code in (
    'unauthorized_actor', 'request_not_pending', 'request_closed',
    'rate_limited', 'storage_error', 'audit_error'
  ));

create or replace function public.finish_verification_document_access(
  p_attempt_id uuid,
  p_event_type text,
  p_byte_count integer
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_attempt public.verification_document_access_events%rowtype;
begin
  if p_event_type not in ('served', 'failed')
    or p_byte_count is null or p_byte_count < 0 or p_byte_count > 4194304 then
    raise exception using errcode = '22023', message = 'invalid access result';
  end if;

  select events.* into v_attempt
  from public.verification_document_access_events as events
  where events.id = p_attempt_id and events.event_type = 'attempt';
  if v_attempt.id is null then
    raise exception using errcode = 'P0002', message = 'access attempt not found';
  end if;

  if p_event_type = 'served' and not exists (
    select 1 from public.verification_requests as requests
    where requests.id = v_attempt.request_id and requests.status = 'pending_review'
  ) then
    insert into public.verification_document_access_events (
      attempt_id, request_id, document_id, actor_id, event_type, reason_code, byte_count
    ) values (
      p_attempt_id, v_attempt.request_id, v_attempt.document_id, v_attempt.actor_id,
      'failed', 'request_closed', 0
    );
    return false;
  end if;

  insert into public.verification_document_access_events (
    attempt_id, request_id, document_id, actor_id, event_type,
    reason_code, byte_count
  ) values (
    p_attempt_id, v_attempt.request_id, v_attempt.document_id, v_attempt.actor_id,
    p_event_type,
    case when p_event_type = 'failed' then 'storage_error' else null end,
    case when p_event_type = 'served' then p_byte_count else 0 end
  );

  return true;
end;
$$;

revoke all on function public.finish_verification_document_access(uuid, text, integer)
  from public, anon, authenticated;
grant execute on function public.finish_verification_document_access(uuid, text, integer)
  to service_role;
