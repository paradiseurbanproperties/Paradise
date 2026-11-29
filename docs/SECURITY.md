# Seguridad

## Estado

Fases 04–07 están verificadas únicamente en la pila local. Catorce migraciones locales contienen el esquema, Storage, Auth, verificación ficticia, publicaciones, fotos, moderación, reportes y política versionada. pgTAP pasó 245 aserciones en seis archivos; `db lint public` terminó sin errores de esquema y reportó tres advertencias `extra` en RPCs de imágenes. Vitest tiene 38 pruebas en diez archivos; lint/typecheck y build de 27 rutas pasaron. E2E local pasó 5 casos y omitió intencionalmente 1. Auth local, CAPTCHA de prueba, confirmación Mailpit y MFA TOTP se probaron localmente. No se aplicaron migraciones remotas ni se verificó SMTP o CAPTCHA de producción. El Supabase anterior no es evidencia para esta app y sigue intacto.

Fase 06 implementa localmente tablas/RLS para solicitudes, documentos, decisiones y eventos; las policies de Storage para lectura/carga directa de `identity-documents` fueron retiradas. El upload del fixture exacto por checksum y reescritura Sharp pasó E2E. pgTAP comprueba permisos, AAL, auto-revisión, auditoría y purga; E2E HTTP local comprueba cola admin+AAL2, denegación no-admin, proxy, fail-closed sin bytes y eliminación por Storage API/Cron local.

La lectura administrativa no genera URLs firmadas reutilizables: un proxy servidor autentica rol admin+AAL2, registra intento, descarga el objeto privado, agrega el resultado de auditoría y responde con `Cache-Control: private, no-store`. Si la auditoría falla, no envía los bytes. Un revisor no puede revisar su propia solicitud. `PARADISE_IDENTITY_DEMO_ENABLED` requiere backend Supabase loopback y flag explícito; se desactiva con `PARADISE_DEPLOYMENT_ENV=production` y en cualquier despliegue Vercel. El servidor admite únicamente el fixture exacto.

La base de publicaciones tiene RLS en listings, imágenes e historiales; reserva una tabla privada para estado de cuenta. El cliente no puede escribir metadata ni subir/borrar objetos directamente. El Route Handler valida la propiedad/estado, limita el multipart a 4 MiB + 64 KiB, decodifica con Sharp, limita dimensiones/píxeles y reescribe a WebP sin metadata. El bucket acepta solo WebP de hasta 4 MiB. Admin+AAL2 puede leer binarios pendientes para moderación con policy Storage específica; la interfaz usa enlaces firmados de cinco minutos. E2E local verificó el flujo, no Vercel remoto.

La aceptación de política se conserva en una tabla versionada con timestamp de PostgreSQL. No hay grants de INSERT para el cliente; `accept_current_listing_policy(uuid)` solo puede ejecutarla `service_role` y valida cuenta activa/correo confirmado. La Server Action exige la casilla antes de llamar a esa RPC. Un trigger impide transición a revisión sin la versión actual. `service_role` permanece en servidor y no se envía al navegador.

Los reportes de publicaciones activas se insertan mediante `submit_listing_report`, con cuenta activa, UUID/motivo/detalles válidos, publicación aún visible y exclusión del vendedor como reportante. Un índice impide reportes duplicados abiertos por la misma cuenta y artículo. RLS deja leer al reportante solo lo propio; administradores con AAL2 pueden leer casos de otras personas, no reportes sobre sus propios artículos. El vendedor no puede leer la tabla ni los eventos. La resolución `review_listing_report` vuelve a comprobar MFA, estado y conflictos, bloquea filas durante la decisión y registra un evento append-only; la retirada mueve la publicación a `rejected`. pgTAP y Playwright verificaron localmente estas reglas. No existe aún un rate limit global por IP para denuncias y el periodo de retención del texto sigue pendiente de definición legal.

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

Las migraciones limitan el cliente a crear/editar su propio perfil, administrar sus preferencias, leer sus consentimientos y asignaciones de rol y consultar categorías activas. Los roles no son escribibles por `anon` ni `authenticated`; `user_consents` los crea el trigger de alta Auth y `listing_policy_acceptances` solo la RPC server-only, con `accepted_at` generado por PostgreSQL. El schema `private` no se expone a la API.

Las 245 aserciones pgTAP de seis archivos cubren grants/RLS fundacionales, Fase 06, publicaciones, política y reportes; incluyen aislamiento de listings e imágenes, transiciones, historial, bloqueo de aceptación directa, acceso Storage público/propietario y admin+AAL2, RPC server-only, no auto-moderación, privacidad del reportante y resolución/auditoría. Vitest tiene 38 pruebas en diez archivos; lint y typecheck pasan. El build genera 27 rutas. La E2E local recorrió creación/duplicación, preview privada, precio, fotos, IDOR, verificación ficticia, MFA, moderación, aceptación de política, reporte duplicado, aislamiento del vendedor y resolución/auditoría; terminó 5 PASS/1 SKIP intencional. No se comprobó SMTP/CAPTCHA/MFA, Storage, Cron ni Vercel remotos; tampoco se usaron documentos reales. No extrapolar cobertura local a servicios remotos.
