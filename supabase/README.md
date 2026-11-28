# Supabase — Paradise Circular

## Estado

Las migraciones `20261128214552_marketplace_foundation.sql` y `20261128230036_storage_foundation.sql` pasaron `supabase db reset` y 49 aserciones pgTAP en una pila local PostgreSQL 17. Se probaron permisos de metadata para `avatars`, `listing-images` e `identity-documents`; no se probó un upload binario HTTP. No se aplicaron cambios a proyectos remotos. `supabase/config.jsonc` no vincula el repositorio a un proyecto remoto.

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
- El cliente no puede insertar asignaciones de rol ni consentimientos; esas escrituras se implementarán desde servidor con validación y autorización explícitas.
- No usar Preview con claves que puedan escribir en una base de producción.
- Tipos iniciales generados desde el Postgres local en `src/types/database.types.ts`; regenera tras cada cambio de esquema con `pnpm dlx supabase@3.4.0 gen types typescript --local > src/types/database.types.ts`.
- `seed.sql` no carga usuarios ni datos de demostración; el catálogo canónico de categorías se crea en la migración.
- Los buckets se crean desde la migración versionada para que el reset local y la instalación aislada reproduzcan sus límites. `avatars` es público para lectura; `listing-images` e `identity-documents` son privados. Las policies requieren carpeta con el UID del propietario. No se concede lectura SQL directa de identificaciones al rol administrador.
- La policy admin para revisión de identidad queda pendiente de Fase 06: el acceso se entregará desde servidor tras autorización y registro de auditoría. No cargar documentos reales.
- `.github/workflows/database.yml` prepara una pila local Supabase y pgTAP en CI; no enlaza un ref remoto ni necesita secretos.
- Usar migraciones imperativas timestamped creadas por la CLI (`pnpm dlx supabase@3.4.0 migration new <nombre>`); revisar cada diff y nunca editar una migración ya aplicada.
- Para pruebas locales, en este host, ejecutar `pnpm dlx supabase@3.4.0 start --exclude logflare,vector`, `pnpm dlx supabase@3.4.0 db reset` y `pnpm dlx supabase@3.4.0 test db`. Las suites `marketplace_foundation.test.sql` y `storage_foundation.test.sql` pasan 49/49 en total. En CI se usa Docker del runner. No usar `db reset --linked` ni enviar seeds al remoto.
- Para comprobar Storage local por HTTP, usar cuentas `example.test` y un archivo binario sintético; borrar usuarios/objetos tras el test. Nunca usar documentos reales ni claves de Production.
- Linter local: `pnpm dlx supabase@3.4.0 db lint --schema public --fail-on error`. El análisis de `storage` puede señalar funciones internas con SQL dinámico; distinguirlas de funciones creadas por migraciones Paradise.
- `supabase/config.jsonc` declara PostgreSQL 17; comprobar y ajustar `db.major_version` al proyecto aislado antes de probar o enlazar.
