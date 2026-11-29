# Supabase — Paradise Circular

## Estado

Las migraciones `20261128214552_marketplace_foundation.sql`, `20261128230036_storage_foundation.sql` y `20261128234302_auth_profiles_and_consents.sql` pasaron `supabase db reset` y 65 aserciones pgTAP en tres archivos sobre una pila local PostgreSQL 17. También existe un smoke HTTP Storage anterior con objetos sintéticos. No se aplicaron cambios a proyectos remotos. `supabase/config.jsonc` no vincula el repositorio a un proyecto remoto.

El proyecto Supabase previamente conectado pertenece a la aplicación anterior y contiene datos y objetos. No ejecutar allí migraciones, seeds, pruebas de escritura ni operaciones de Storage.

La CLI de Supabase no está instalada como dependencia del proyecto ni en PATH. `supabase 3.4.0` se ejecuta temporalmente con `pnpm dlx`; no se añadió dependencia. Podman rootless está disponible y la pila inicia excluyendo `logflare,vector` por la limitación del socket Docker en este entorno. No se necesita instalar `psql` en el host: CLI ejecuta la suite pgTAP contra el Postgres local.

## Preparar el entorno aislado

El propietario debe crear un proyecto separado en Supabase Dashboard, seleccionar organización, región y plan, configurar una contraseña fuerte y facilitar el project_ref para vincular el MCP. Después se documentará la separación Development, Preview y Production. No compartir contraseñas ni tokens en el chat o en Git.

## Reglas

- Crear migraciones nuevas y reproducibles con CLI; aplicar únicamente en una pila local o al project_ref aislado confirmado.
- No copiar migraciones del archivo histórico a la ruta activa. Se conservan en archive/real-estate/supabase/migrations.
- Activar RLS en tablas expuestas y policies específicas por operación y propietario.
- Mantener documentos de identidad en Storage privado; para pruebas solo usar archivos ficticios.
- service_role y secret keys son exclusivamente de servidor y no se guardan en el navegador.
- El cliente no puede insertar asignaciones de rol ni consentimientos. `private.handle_auth_user_created()` crea el rol base `user` y consentimientos al alta Auth; ignora `role` de metadata y valida las versiones vigentes.
- No usar Preview con claves que puedan escribir en una base de producción.
- Tipos iniciales generados desde el Postgres local en `src/types/database.types.ts`; regenera tras cada cambio de esquema con `pnpm dlx supabase@3.4.0 gen types typescript --local > src/types/database.types.ts`.
- `seed.sql` no carga usuarios ni datos de demostración; el catálogo canónico de categorías se crea en la migración.
- Los buckets se crean desde la migración versionada para que el reset local y la instalación aislada reproduzcan sus límites. `avatars` es público para lectura; `listing-images` e `identity-documents` son privados. Las policies requieren carpeta con el UID del propietario. No se concede lectura SQL directa de identificaciones al rol administrador.
- La policy admin para revisión de identidad queda pendiente de Fase 06: el acceso se entregará desde servidor tras autorización y registro de auditoría. No cargar documentos reales.
- `.github/workflows/database.yml` prepara una pila local Supabase y pgTAP en CI; no enlaza un ref remoto ni necesita secretos.
- Usar migraciones imperativas timestamped creadas por la CLI (`pnpm dlx supabase@3.4.0 migration new <nombre>`); revisar cada diff y nunca editar una migración ya aplicada.
- Antes de iniciar Auth local, establece `SUPABASE_AUTH_CAPTCHA_SECRET` con la clave dummy “Always pass” documentada por Cloudflare y referenciada en `supabase/.env.example`; no es un secreto de producción. La CLI lee la variable al iniciar Auth; cambios de configuración requieren `supabase stop` y `supabase start`.
- Para pruebas locales, ejecutar `pnpm dlx supabase@3.4.0 start --exclude logflare,vector`, `pnpm dlx supabase@3.4.0 test db` y `pnpm test:e2e:local`. Las suites `marketplace_foundation.test.sql`, `storage_foundation.test.sql` y `auth_bootstrap.test.sql` pasan 65/65. `pnpm test:e2e:local:captcha-fail` cambia temporalmente a Turnstile “Always fail” y restaura “Always pass”; reinicia Auth y conserva los datos de DB.
- Los helpers E2E validan que la API de Supabase sea exactamente `127.0.0.1:54321` y ocultan las claves generadas por la CLI. No ejecutan `db reset`; la reconstrucción total de la base debe ser manual y solo en una pila cuyos datos se puedan reemplazar. Nunca usar `db reset --linked` ni enviar seeds al remoto.
- Para comprobar Storage local por HTTP, usar cuentas `example.test` y un archivo binario sintético; borrar usuarios/objetos tras el test. Nunca usar documentos reales ni claves de Production.
- Linter local: `pnpm dlx supabase@3.4.0 db lint --schema public --fail-on error`. El análisis de `storage` puede señalar funciones internas con SQL dinámico; distinguirlas de funciones creadas por migraciones Paradise.
- `supabase/config.jsonc` declara PostgreSQL 17; comprobar y ajustar `db.major_version` al proyecto aislado antes de probar o enlazar.
