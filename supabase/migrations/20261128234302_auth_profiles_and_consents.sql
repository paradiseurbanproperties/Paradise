-- Provision a least-privilege account profile and immutable consent snapshots on signup.
-- Legal document versions are deliberately fixed in the database and app constants.

create or replace function private.handle_auth_user_created()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_username text := new.raw_user_meta_data ->> 'username';
  v_display_name text := new.raw_user_meta_data ->> 'display_name';
  v_terms_version text := new.raw_user_meta_data ->> 'terms_version';
  v_privacy_version text := new.raw_user_meta_data ->> 'privacy_version';
begin
  if v_username is null
    or v_username <> pg_catalog.lower(pg_catalog.btrim(v_username))
    or v_username !~ '^[a-z0-9_]{3,30}$'
    or v_display_name is null
    or pg_catalog.char_length(pg_catalog.btrim(v_display_name)) not between 1 and 80
    or v_terms_version is distinct from 'draft-2026-11-28'
    or v_privacy_version is distinct from 'draft-2026-11-28'
  then
    raise exception using
      errcode = '22023',
      message = 'invalid signup metadata';
  end if;

  insert into public.profiles (id, username, display_name)
  values (new.id, v_username, pg_catalog.btrim(v_display_name));

  insert into public.user_roles (user_id, role)
  values (new.id, 'user');

  insert into public.user_preferences (user_id)
  values (new.id);

  insert into public.user_consents (user_id, document_type, document_version)
  values
    (new.id, 'terms', v_terms_version),
    (new.id, 'privacy', v_privacy_version);

  return new;
end;
$$;

revoke all on function private.handle_auth_user_created() from public, anon, authenticated, service_role;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function private.handle_auth_user_created();
