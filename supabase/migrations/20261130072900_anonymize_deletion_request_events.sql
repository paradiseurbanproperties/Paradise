-- A user deletion must be able to anonymize the actor FK while preserving
-- immutable event content. No client role has UPDATE on this private table.
create or replace function private.prevent_account_deletion_event_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE'
    and old.actor_id is not null and new.actor_id is null
    and row(old.id, old.request_id, old.action_code, old.created_at)
      is not distinct from row(new.id, new.request_id, new.action_code, new.created_at)
  then
    return new;
  end if;
  raise exception 'Account deletion event history is immutable' using errcode = '42501';
end;
$$;
