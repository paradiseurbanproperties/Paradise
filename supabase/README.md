# Supabase — Paradise Circular

## Estado

Las migraciones fundacionales y Auth/Storage, tres de Fase 06, ocho de Fase 07, cuatro de Fase 08 y cuatro de Fase 09 (22 activas en total) se aplicaron incrementalmente a Postgres local sin reset. Once archivos pgTAP pasan 423 checks. Fases 07–09 están verificadas localmente. F08 usa PostGIS 3.3.7; F09 incluye conversaciones, mensajes append-only, inbox privado, notificaciones sin cuerpo, RLS, rate limit, reportes y topics privados. E2E focal y regresión completa posterior a notificaciones pasaron (7 PASS/1 SKIP intencional). `db lint public --fail-on error` encontró cero errores y tres avisos `extra` previos en RPCs de imágenes. Ninguna migración remota fue aplicada. `supabase/config.jsonc` no vincula un proyecto remoto; el MCP disponible apunta al proyecto anterior.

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
- Tipos generados desde Postgres local en `src/types/database.types.ts`; regenera tras cada cambio de esquema con `pnpm dlx supabase@3.4.0 gen types typescript --schema public > src/types/database.types.ts` (CLI v3 usa local por defecto; no agregar `--remote`). Los clientes server/browser/service consumen ahora el tipo `Database`.
- `seed.sql` no carga usuarios ni datos de demostración; el catálogo canónico de categorías se crea en la migración.
- Los buckets se crean desde migración versionada. `avatars` es público para lectura; `listing-images` e `identity-documents` son privados. `listing-images` permite lectura para publicaciones visibles, propias o pendientes cuando admin+AAL2 modera. El handler acepta JPEG/PNG/WebP, decodifica y reescribe WebP de hasta 4 MiB; sin escrituras directas del cliente. Fase 06 retira policies directas de identidad: solo servidor procesa el fixture ficticio y el proxy audita cada lectura admin+AAL2. No cargar documentos reales.
- `.github/workflows/database.yml` prepara una pila local Supabase y pgTAP en CI; no enlaza un ref remoto ni necesita secretos.
- Usar migraciones imperativas timestamped creadas por la CLI (`pnpm dlx supabase@3.4.0 migration new <nombre>`); revisar cada diff y nunca editar una migración ya aplicada.
- Antes de iniciar Auth local, establece `SUPABASE_AUTH_CAPTCHA_SECRET` con la clave dummy “Always pass” documentada por Cloudflare y referenciada en `supabase/.env.example`; no es un secreto de producción. TOTP queda habilitado en `supabase/config.jsonc`; enrolamiento y reto se probaron localmente. El helper reinicia la pila sin `--no-backup` para inyectar CAPTCHA y conserva el volumen; cambios de configuración requieren reiniciar Auth sin borrar volúmenes.
- Para pruebas locales, ejecutar `pnpm dlx supabase@3.4.0 start --exclude logflare,vector`, `pnpm dlx supabase@3.4.0 test db` y `pnpm test:e2e:local`. Once archivos pgTAP pasan 423/423. La regresión local verifica Auth, fixture, MFA, moderación de identidad, política versionada, publicaciones, catálogo, reportes, radio sintético, favoritos, mensajería/avisos privados, axe, teclado y viewport móvil. El E2E focal `pnpm test:e2e:local e2e/messaging.spec.ts` verifica mensajes bilaterales, aviso por Realtime/marcado leído y 404 para tercero. `pnpm test:e2e:local:captcha-fail` prueba rechazo y restaura “Always pass”. Los helpers comprueban loopback y limpian sus usuarios/objetos sintéticos.
- Los helpers E2E validan que la API de Supabase sea exactamente `127.0.0.1:54321` y ocultan las claves generadas por la CLI. No ejecutan `db reset`; la reconstrucción total de la base debe ser manual y solo en una pila cuyos datos se puedan reemplazar. Nunca usar `db reset --linked` ni enviar seeds al remoto.
- Para comprobar Storage local por HTTP, usar cuentas `example.test` y un archivo binario sintético; borrar usuarios/objetos tras el test. Nunca usar documentos reales ni claves de Production.
- Linter local: `pnpm dlx supabase@3.4.0 db lint --schema public --fail-on error`. El análisis de `storage` puede señalar funciones internas con SQL dinámico; distinguirlas de funciones creadas por migraciones Paradise.
- `supabase/config.jsonc` declara PostgreSQL 17; comprobar y ajustar `db.major_version` al proyecto aislado antes de probar o enlazar.
