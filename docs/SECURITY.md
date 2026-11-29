# Seguridad

## Estado

Fases 04–06 están verificadas únicamente en la pila local; Fase 07 continúa en progreso. Nueve migraciones locales contienen el esquema, Storage, Auth, verificación ficticia y base de publicaciones. Las suites pgTAP pasaron 166 aserciones en cinco archivos; `db lint public` no encontró errores. Auth local, carga del fixture y MFA TOTP se probaron con Mailpit. No se aplicaron migraciones remotas ni se verificó un SMTP o CAPTCHA de producción. El Supabase anterior no es evidencia para esta app ni será modificado.

Fase 06 implementa localmente tablas/RLS para solicitudes, documentos, decisiones y eventos; las policies de Storage para lectura/carga directa de `identity-documents` fueron retiradas. El upload del fixture exacto por checksum y reescritura Sharp pasó E2E. pgTAP comprueba permisos, AAL, auto-revisión, auditoría y purga; E2E HTTP local comprueba cola admin+AAL2, denegación no-admin, proxy, fail-closed sin bytes y eliminación por Storage API/Cron local.

La lectura administrativa no genera URLs firmadas reutilizables: un proxy servidor autentica rol admin+AAL2, registra intento, descarga el objeto privado, agrega el resultado de auditoría y responde con `Cache-Control: private, no-store`. Si la auditoría falla, no envía los bytes. Un revisor no puede revisar su propia solicitud. `PARADISE_IDENTITY_DEMO_ENABLED` requiere backend Supabase loopback y flag explícito; se desactiva con `PARADISE_DEPLOYMENT_ENV=production` y en cualquier despliegue Vercel. El servidor admite únicamente el fixture exacto.

La base de publicaciones tiene RLS en listings, imágenes e historiales; reserva una tabla privada para estado de cuenta. El cliente no puede escribir metadata de imagen ni subir/borrar objetos. La policy Storage permite leer binarios solo si existe metadata unida a una publicación visible, o si el propietario consulta su propio artículo. El bucket acepta únicamente WebP hasta 4 MiB, a la espera de que se implemente el handler servidor que decodificará y reescribirá fotos. No subir fotos directamente desde el navegador.

## Controles requeridos

- Validar entradas y autorización en servidor; no confiar en estados enviados por el navegador.
- RLS en tablas expuestas, Storage privado para datos sensibles y mínimo privilegio.
- Nunca exponer service_role, claves secretas ni tokens en código de cliente, logs o Git.
- Proteger operaciones sensibles con rate limiting, límites de solicitudes, idempotencia y auditoría minimizada.
- Evitar IDOR, XSS, CSRF donde aplique, escalamiento de privilegios y caché pública de datos privados.
- MFA para operaciones administrativas sensibles; separación de permisos y revisiones auditables.
- Usar CAPTCHA integrado con Auth sin validar dos veces un token de un solo uso.
- No recopilar identificaciones reales ni datos de pago reales en la fase académica.
- El trigger `private.handle_auth_user_created()` valida nombre público y versiones de consentimiento, ignora `raw_user_meta_data.role`, crea únicamente el rol `user` y ejecuta con `search_path` fijo y permisos de ejecución revocados a roles de API.
- La sesión se refresca en `src/proxy.ts` mediante `getClaims`; el callback PKCE mantiene el host del site URL configurado para que el intercambio no pierda cookies. Las rutas privadas también verifican la identidad del lado servidor.
- Los helpers E2E usan las claves dummy oficiales únicamente contra Supabase local. El script comprueba el endpoint loopback y no hace reset ni elimina datos de la base.
- `SUPABASE_SERVICE_ROLE_KEY` solo se consume en módulos `server-only`; el helper E2E solo la obtiene de `supabase status` después de exigir el endpoint local loopback y nunca imprime su valor.
- TOTP se habilita en `supabase/config.jsonc`; la pila local se reinició conservando el volumen y el E2E comprobó enrolamiento, reto de login y operación bajo admin+AAL2. pgTAP confirma que las RPC administrativas rechazan AAL1 y admiten AAL2.
- El endpoint de retención requiere `CRON_SECRET` y no guarda el secreto. pgTAP y E2E local confirman que se conserva metadata si persiste el objeto, y que Storage API/Cron eliminan el binario antes de finalizar la purga. La programación de Vercel Cron y el Supabase remoto no se verificaron.
- La pila local establece límites nativos de Supabase Auth para sign-in/sign-up, verificación de tokens, refresh y envío de correo. Falta revisar/configurar límites por proyecto remoto; no hay rate limiting global por IP para toda la aplicación.

## Verificación

Las migraciones limitan el cliente a crear/editar su propio perfil, administrar sus preferencias, leer sus consentimientos y asignaciones de rol y consultar categorías activas. Los roles no son escribibles por `anon` ni `authenticated`; las aceptaciones se insertan dentro del trigger de alta, y `accepted_at` queda bajo el valor por defecto de PostgreSQL. El schema `private` no se expone a la API.

Las 166 aserciones pgTAP de cinco archivos cubren grants/RLS fundacionales, Fase 06 y publicaciones; incluyen aislamiento de listings e imágenes, transiciones, historial, acceso Storage público/propietario, AAL1/AAL2 y denegación de auto-moderación. Las 26 pruebas unitarias actuales, lint y typecheck pasan. Las pruebas E2E existentes validan Auth/verificación, no aún el CRUD de publicaciones. No se comprobó SMTP/CAPTCHA/MFA, Storage ni Cron remotos; tampoco se usaron documentos reales. No extrapolar cobertura local a proyectos remotos.
