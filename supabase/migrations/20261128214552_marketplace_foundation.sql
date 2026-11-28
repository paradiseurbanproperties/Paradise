-- Paradise Circular: foundational public data and authorization boundaries.
-- Validated on the isolated local Supabase stack; not applied to remote Supabase.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to service_role;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null,
  display_name text not null,
  bio text not null default '',
  avatar_path text,
  municipality text,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  constraint profiles_username_format check (
    username = pg_catalog.lower(username)
    and username ~ '^[a-z0-9_]{3,30}$'
  ),
  constraint profiles_display_name_length check (
    pg_catalog.char_length(pg_catalog.btrim(display_name)) between 1 and 80
  ),
  constraint profiles_bio_length check (pg_catalog.char_length(bio) <= 500),
  constraint profiles_avatar_path_length check (
    avatar_path is null or pg_catalog.char_length(avatar_path) between 1 and 500
  ),
  constraint profiles_municipality_length check (
    municipality is null or pg_catalog.char_length(municipality) between 1 and 120
  )
);

create unique index profiles_username_unique on public.profiles (username);

create table public.user_roles (
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('user', 'admin')),
  created_at timestamptz not null default pg_catalog.now(),
  primary key (user_id, role)
);

create table public.user_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  theme text not null default 'system' check (theme in ('system', 'light', 'dark')),
  locale text not null default 'es-MX',
  timezone text not null default 'America/Mexico_City',
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  constraint user_preferences_locale_length check (
    pg_catalog.char_length(locale) between 2 and 35
  ),
  constraint user_preferences_timezone_length check (
    pg_catalog.char_length(timezone) between 1 and 100
  )
);

create table public.user_consents (
  user_id uuid not null references auth.users (id) on delete cascade,
  document_type text not null check (document_type in ('terms', 'privacy')),
  document_version text not null,
  accepted_at timestamptz not null default pg_catalog.now(),
  primary key (user_id, document_type, document_version),
  constraint user_consents_version_length check (
    pg_catalog.char_length(document_version) between 1 and 40
  )
);

create table public.categories (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  parent_id uuid references public.categories (id) on delete restrict,
  name text not null,
  slug text not null unique,
  description text not null default '',
  sort_order smallint not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  constraint categories_parent_not_self check (parent_id is null or parent_id <> id),
  constraint categories_name_length check (
    pg_catalog.char_length(pg_catalog.btrim(name)) between 1 and 80
  ),
  constraint categories_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  constraint categories_description_length check (pg_catalog.char_length(description) <= 500)
);

create index categories_parent_id_idx on public.categories (parent_id);

create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;

revoke all on function private.set_updated_at() from public, anon, authenticated;
grant execute on function private.set_updated_at() to anon, authenticated, service_role;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function private.set_updated_at();

create trigger user_preferences_set_updated_at
before update on public.user_preferences
for each row execute function private.set_updated_at();

create trigger categories_set_updated_at
before update on public.categories
for each row execute function private.set_updated_at();

alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.user_preferences enable row level security;
alter table public.user_consents enable row level security;
alter table public.categories enable row level security;

create policy "Public profiles are readable"
on public.profiles for select to anon, authenticated
using (true);

create policy "Users create their own profile"
on public.profiles for insert to authenticated
with check (id = (select auth.uid()));

create policy "Users update their own profile"
on public.profiles for update to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

create policy "Users read their own roles"
on public.user_roles for select to authenticated
using (user_id = (select auth.uid()));

create policy "Users manage their own preferences"
on public.user_preferences for select to authenticated
using (user_id = (select auth.uid()));

create policy "Users create their own preferences"
on public.user_preferences for insert to authenticated
with check (user_id = (select auth.uid()));

create policy "Users update their own preferences"
on public.user_preferences for update to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

create policy "Users delete their own preferences"
on public.user_preferences for delete to authenticated
using (user_id = (select auth.uid()));

create policy "Users read their own consents"
on public.user_consents for select to authenticated
using (user_id = (select auth.uid()));

create policy "Anyone reads active categories"
on public.categories for select to anon, authenticated
using (is_active);

revoke all on table public.profiles from public, anon, authenticated, service_role;
revoke all on table public.user_roles from public, anon, authenticated, service_role;
revoke all on table public.user_preferences from public, anon, authenticated, service_role;
revoke all on table public.user_consents from public, anon, authenticated, service_role;
revoke all on table public.categories from public, anon, authenticated, service_role;

grant select on table public.profiles to anon, authenticated;
grant insert (id, username, display_name, bio, avatar_path, municipality)
  on table public.profiles to authenticated;
grant update (username, display_name, bio, avatar_path, municipality)
  on table public.profiles to authenticated;

grant select on table public.user_roles to authenticated;

grant select on table public.user_preferences to authenticated;
grant insert (user_id, theme, locale, timezone)
  on table public.user_preferences to authenticated;
grant update (theme, locale, timezone)
  on table public.user_preferences to authenticated;
grant delete on table public.user_preferences to authenticated;

grant select on table public.user_consents to authenticated;

grant select on table public.categories to anon, authenticated;

grant all on table public.profiles to service_role;
grant all on table public.user_roles to service_role;
grant all on table public.user_preferences to service_role;
grant select on table public.user_consents to service_role;
grant insert (user_id, document_type, document_version)
  on table public.user_consents to service_role;
grant all on table public.categories to service_role;

insert into public.categories (name, slug, description, sort_order) values
  ('Tecnología', 'tecnologia', 'Dispositivos y accesorios tecnológicos de segunda vida.', 10),
  ('Electrónica', 'electronica', 'Equipos y componentes electrónicos reutilizables.', 20),
  ('Ropa y accesorios', 'ropa-accesorios', 'Prendas y accesorios listos para seguirse usando.', 30),
  ('Muebles', 'muebles', 'Muebles usados, restaurados o reacondicionados.', 40),
  ('Hogar', 'hogar', 'Artículos reutilizables para el hogar.', 50),
  ('Libros', 'libros', 'Libros y materiales de lectura reutilizables.', 60),
  ('Herramientas', 'herramientas', 'Herramientas para reparar, crear y mantener.', 70),
  ('Deportes', 'deportes', 'Equipo deportivo y para actividades al aire libre.', 80),
  ('Movilidad', 'movilidad', 'Artículos reutilizables para movilidad personal.', 90),
  ('Juguetes', 'juguetes', 'Juguetes y juegos en condiciones seguras de uso.', 100),
  ('Electrodomésticos', 'electrodomesticos', 'Electrodomésticos usados y reacondicionados.', 110),
  ('Materiales reciclables', 'materiales-reciclables', 'Materiales aptos para reutilización o reciclaje.', 120),
  ('Otros', 'otros', 'Artículos circulares que aún no tienen una categoría propia.', 130)
on conflict (slug) do nothing;
