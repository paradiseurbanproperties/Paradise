# Supabase — Paradise Circular

## Estado

Las tres migraciones fundacionales (`20261128214552`, `20261128230036`, `20261128234302`) pasaron `supabase db reset` y 65 aserciones pgTAP en tres archivos sobre una pila local PostgreSQL 17. Las tres migraciones de Fase 06 (`20261129011735`, `20261129014122`, `20261129015503`) y las tres de Fase 07 (`20261129030422`, `20261129032421`, `20261129032747`) se aplicaron incrementalmente, sin reset. Cinco suites pasan 166 aserciones y `db lint public` no encontró errores. Fase 07 sigue incompleta: no hay carga de fotos por servidor ni pruebas E2E de publicaciones. No se aplicaron cambios remotos. `supabase/config.jsonc` no vincula el repositorio a un proyecto remoto.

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
- Los buckets se crean desde la migración versionada para que el reset local y la instalación aislada reproduzcan sus límites. `avatars` es público para lectura; `listing-images` e `identity-documents` son privados. Fase 07 restringe la lectura de `listing-images` a objetos adjuntos a una publicación visible o propia; solo admite WebP hasta 4 MiB y no tiene escrituras directas de cliente. El handler validado de upload aún está pendiente. Fase 06 retira todas las policies Storage directas para identidad: solo servidor carga el JPEG saneado y el proxy audita cada lectura admin+AAL2. No cargar documentos reales.
- `.github/workflows/database.yml` prepara una pila local Supabase y pgTAP en CI; no enlaza un ref remoto ni necesita secretos.
- Usar migraciones imperativas timestamped creadas por la CLI (`pnpm dlx supabase@3.4.0 migration new <nombre>`); revisar cada diff y nunca editar una migración ya aplicada.
- Antes de iniciar Auth local, establece `SUPABASE_AUTH_CAPTCHA_SECRET` con la clave dummy “Always pass” documentada por Cloudflare y referenciada en `supabase/.env.example`; no es un secreto de producción. TOTP queda habilitado en `supabase/config.jsonc`; enrolamiento y reto se probaron localmente. El helper reinicia la pila sin `--no-backup` para inyectar CAPTCHA y conserva el volumen; cambios de configuración requieren reiniciar Auth sin borrar volúmenes.
- Para pruebas locales, ejecutar `pnpm dlx supabase@3.4.0 start --exclude logflare,vector`, `pnpm dlx supabase@3.4.0 test db` y `pnpm test:e2e:local`. Las cinco suites pgTAP actuales pasan 166/166. E2E existente verifica registro, fixture, TOTP, cola/proxy admin+AAL2, audit fail-closed, decisión, Storage y purga Cron local; aún no incluye publicaciones. `pnpm test:e2e:local:captcha-fail` prueba rechazo y restaura “Always pass”. Los helpers comprueban loopback y conservan los datos.
- Los helpers E2E validan que la API de Supabase sea exactamente `127.0.0.1:54321` y ocultan las claves generadas por la CLI. No ejecutan `db reset`; la reconstrucción total de la base debe ser manual y solo en una pila cuyos datos se puedan reemplazar. Nunca usar `db reset --linked` ni enviar seeds al remoto.
- Para comprobar Storage local por HTTP, usar cuentas `example.test` y un archivo binario sintético; borrar usuarios/objetos tras el test. Nunca usar documentos reales ni claves de Production.
- Linter local: `pnpm dlx supabase@3.4.0 db lint --schema public --fail-on error`. El análisis de `storage` puede señalar funciones internas con SQL dinámico; distinguirlas de funciones creadas por migraciones Paradise.
- `supabase/config.jsonc` declara PostgreSQL 17; comprobar y ajustar `db.major_version` al proyecto aislado antes de probar o enlazar.
