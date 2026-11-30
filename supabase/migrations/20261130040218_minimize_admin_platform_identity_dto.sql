-- Fase 13: el DTO administrativo no necesita revelar el UUID interno del actor.
create or replace function public.admin_get_platform_identity()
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

  return (
    select pg_catalog.jsonb_build_object(
      'settings', pg_catalog.jsonb_build_object(
        'siteName', settings.site_name,
        'tagline', settings.tagline,
        'supportEmail', settings.support_email,
        'updatedAt', settings.updated_at
      ),
      'recentChanges', coalesce((
        select pg_catalog.jsonb_agg(
          pg_catalog.jsonb_build_object(
            'eventId', events.id::text,
            'actorUsername', profiles.username,
            'previousValues', events.previous_values,
            'newValues', events.new_values,
            'changedAt', events.changed_at
          ) order by events.changed_at desc, events.id desc
        )
        from (
          select audit.*
          from private.platform_identity_audit_events as audit
          order by audit.changed_at desc, audit.id desc
          limit 20
        ) as events
        left join public.profiles as profiles on profiles.id = events.actor_user_id
      ), '[]'::jsonb)
    )
    from private.platform_identity_settings as settings
    where settings.singleton
  );
end;
$$;
