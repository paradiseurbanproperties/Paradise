# Despliegue

## Estado verificado el 2026-11-29

El 2026-11-29 se ejecutó y verificó el reset de los esquemas de aplicación del Supabase `fqrzfulabbjvcdusrvhu` con las 22 migraciones locales hasta `20261129191502`. Ya no existen sus tablas inmobiliarias; el conteo de usuarios Auth es 0. Storage conserva el bucket privado antiguo `property-images` con 18 objetos. El corte puede dejar inoperante el sitio inmobiliario que todavía dependa de esas tablas.

El 2026-11-29 se publicó `1399ecea3d62927cd23b7a4c909176f2492a6277` a `main`. Vercel creó el deployment de producción `dpl_J1yMrVwGXXkmJgaW2ZADeKW9qphW` y MCP confirmó `READY`. Una comprobación HTTP fue redirigida al login/SSO de Vercel; no se verificó una sesión autenticada ni el flujo de usuario.

## Separación pendiente

- Development y Preview deben usar bases separadas de Production; previews no tendrán escritura en Production.
- La base principal de Paradise usa el ref existente confirmado por el propietario. El push autorizado a `main` inició automáticamente el deployment vinculado de Vercel.
- Antes de publicar la app, completar las fases de validación, configurar Auth/SMTP/CAPTCHA por ambiente y comprobar el rollback.
- Revisar Site URL y Redirect URLs de Auth por ambiente.
- No mostrar valores secretos al inspeccionar variables.

## Variables de Auth

- Next.js recibe `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` y `NEXT_PUBLIC_TURNSTILE_SITE_KEY` por ambiente. Son configuración pública del cliente.
- `SUPABASE_AUTH_CAPTCHA_SECRET` pertenece a la configuración de la CLI Supabase local (`supabase/.env.example`) y no al entorno público de Next.js. El secreto dummy está permitido solo en la pila local de pruebas. Un proyecto remoto requiere su propia configuración Turnstile y correo SMTP; no se han configurado ni verificado.
- `pnpm test:e2e:local` y `pnpm test:e2e:local:captcha-fail` verifican que el API objetivo sea `127.0.0.1:54321`, ocultan las claves generadas por la CLI y conservan el volumen de datos al reiniciar Auth. Next.js carga `.env.local` durante el build como parte de su mecanismo estándar; el helper no lo inspecciona ni modifica, y pasa las variables públicas necesarias explícitamente para que los tests usen la instancia local.

## Verificación y retención (configuración local, no desplegada)

- `SUPABASE_SERVICE_ROLE_KEY`: secreto exclusivamente de servidor. Nunca usar `NEXT_PUBLIC_`; el cliente de servicio se importa desde módulos `server-only`.
- `PARADISE_DEPLOYMENT_ENV`: usar `production` en despliegues propios; Vercel también se detecta automáticamente. `PARADISE_IDENTITY_DEMO_ENABLED` solo funciona con flag explícito y backend Supabase loopback, y se apaga con `PARADISE_DEPLOYMENT_ENV=production` o en cualquier Vercel. La build local de E2E configura `development`; el servidor acepta únicamente el SHA-256 del fixture ficticio.
- `CRON_SECRET`: secreto aleatorio requerido para `GET /api/internal/purge-verifications`; configurar en los ambientes que ejecuten la limpieza.
- `vercel.json` registra la ruta de purga diaria. El handler se validó por HTTP contra Supabase local con secreto efímero; el Cron de Vercel no se ha configurado, desplegado ni comprobado. Frecuencia/precisión efectiva depende del plan y configuración remota.
- Auth TOTP está habilitado en `supabase/config.jsonc` para pruebas locales; enrolamiento y reto de login se probaron localmente. Site URL, redirect URLs, factores y secretos de Production no se han cambiado ni verificado.

## Publicación

Antes de cada bloque publicado se revisan CI, logs, variables por ambiente, rutas críticas, rollback y destino exacto. El propietario autorizó desde el 2026-11-29 el push fast-forward de cada bloque funcional a `origin/main`; se verifica el SHA remoto antes de escribir y nunca se hace force push. El push a la rama conectada puede iniciar el deployment de producción de Vercel.

### Carga de imágenes de publicaciones

El Route Handler aplica un límite propio de 4 MiB + 64 KiB al multipart de una sola imagen, decodifica y vuelve a codificar el archivo antes de Storage. Esto se verificó en build y E2E local; no se ha comprobado contra límites, variables ni deployment de Vercel. Mantener Supabase de Preview aislado de Production y volver a verificar el flujo en un proyecto de prueba antes de habilitarlo en un ambiente remoto.

### Configuración administrativa de fotografías

La Fase 13 añade las migraciones locales `20261130043357` y `20261130044334`, aplicadas también a Production mediante MCP como `admin_listing_image_limit` y `remove_unused_listing_image_limit_variables`; Production registra 47 migraciones y el límite inicial es 10. El SHA `1399ece` se desplegó automáticamente en Vercel y quedó `READY`; login/SSO impidió verificar las rutas con una sesión de usuario.
