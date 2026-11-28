# Supabase — Paradise Circular

## Estado

Hay una migración fundacional local (`supabase/migrations/20261128214552_marketplace_foundation.sql`), todavía sin ejecutar ni validar. El archivo local supabase/config.jsonc es configuración de desarrollo; por sí solo no vincula este repositorio a un proyecto remoto.

El proyecto Supabase previamente conectado pertenece a la aplicación anterior y contiene datos y objetos. No ejecutar allí migraciones, seeds, pruebas de escritura ni operaciones de Storage.

La CLI de Supabase no está instalada como dependencia del proyecto ni en PATH. `supabase 3.4.0` se ejecutó temporalmente con `pnpm dlx` para generar la migración; no se añadió dependencia. Docker/Podman y `psql` no están disponibles, así que la pila local y las pruebas PostgreSQL aún no pueden ejecutarse en este entorno.

## Preparar el entorno aislado

El propietario debe crear un proyecto separado en Supabase Dashboard, seleccionar organización, región y plan, configurar una contraseña fuerte y facilitar el project_ref para vincular el MCP. Después se documentará la separación Development, Preview y Production. No compartir contraseñas ni tokens en el chat o en Git.

## Reglas

- Crear migraciones nuevas y reproducibles con CLI; aplicar únicamente en una pila local o al project_ref aislado confirmado.
- No copiar migraciones del archivo histórico a la ruta activa. Se conservan en archive/real-estate/supabase/migrations.
- Activar RLS en tablas expuestas y policies específicas por operación y propietario.
- Mantener documentos de identidad en Storage privado; para pruebas solo usar archivos ficticios.
- service_role y secret keys son exclusivamente de servidor y no se guardan en el navegador.
- El cliente no puede insertar asignaciones de rol ni consentimientos; esas escrituras se implementarán desde servidor con validación y autorización explícitas.
- No usar Preview con claves que puedan escribir en una base de producción.
- Generar los tipos TypeScript desde el esquema aislado cuando se cree.
- `seed.sql` no carga usuarios ni datos de demostración; el catálogo canónico de categorías se crea en la migración.
- `.github/workflows/database.yml` prepara una pila local Supabase y pgTAP en CI; no enlaza un ref remoto ni necesita secretos.
- Usar migraciones imperativas timestamped creadas por la CLI (`pnpm dlx supabase@3.4.0 migration new <nombre>`); revisar cada diff y nunca editar una migración ya aplicada.
- Para pruebas locales se requiere instalar un runtime Docker-compatible y ejecutar `pnpm dlx supabase@3.4.0 start`, `pnpm dlx supabase@3.4.0 db reset` y `pnpm dlx supabase@3.4.0 test db`. La suite inicial está en `supabase/tests/database/marketplace_foundation.test.sql`. No usar `db reset --linked` ni enviar seeds al remoto.
- `supabase/config.jsonc` declara PostgreSQL 17; comprobar y ajustar `db.major_version` al proyecto aislado antes de probar o enlazar.
