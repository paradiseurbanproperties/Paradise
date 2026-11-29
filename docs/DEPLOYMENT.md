# Despliegue

## Estado verificado el 2026-11-28

El proyecto Vercel existente está conectado al repositorio original y despliega la rama main. La consulta de solo lectura mostró un deployment Ready del sitio anterior. Esta reconstrucción local no ha sido desplegada y no se modificó configuración remota.

La comprobación actual muestra los conectores GitHub y Vercel sin conexión en esta cuenta. Vercel CLI sí permitió lectura; la autenticación de `gh` no es válida. Las herramientas MCP de Supabase están disponibles, pero apuntan al ref anterior y tienen operaciones de escritura, por lo que no se usaron para modificarlo. No se hizo push.

## Separación pendiente

- Development debe usar un Supabase aislado.
- Preview debe usar un Supabase separado, sin credenciales de escritura de Production.
- Production no se sustituye hasta validar Fase 18 y recibir autorización expresa.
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

Antes de cualquier publicación se revisarán CI, logs, variables por ambiente, rutas críticas, rollback y destino exacto del proyecto. Cualquier cambio de producción o push requiere autorización específica del propietario.

### Carga de imágenes de publicaciones

El Route Handler aplica un límite propio de 4 MiB + 64 KiB al multipart de una sola imagen, decodifica y vuelve a codificar el archivo antes de Storage. Esto se verificó en build y E2E local; no se ha comprobado contra límites, variables ni deployment de Vercel. Mantener Supabase de Preview aislado de Production y volver a verificar el flujo en un proyecto de prueba antes de habilitarlo en un ambiente remoto.
