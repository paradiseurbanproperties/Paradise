# Despliegue

## Production vigente — 2026-11-30

El commit `dcbc4958e752add77620f90bc739d7e50e193218` está en `main`; Vercel deployment `dpl_QEidsRYZfyjUp2L55Ng8Sy6wxMJo` terminó `READY` y quedó ligado a `paradise-kappa-gray.vercel.app`. `/`, `/publicaciones` y `/iniciar-sesion` respondieron HTTP 200 mediante lectura anónima. No se probó una sesión autenticada ni se escribieron datos. Production usa el proyecto Supabase `fqrzfulabbjvcdusrvhu`; el Preview de rediseño sigue sin conexión Supabase.

## Preview de la rama de rediseño — 2026-11-30

El commit `5693ccdb5fd65a5ee9ca875e850424d41f9b6a02` de `redesign/paradise-circular` generó el deployment `dpl_3qu8xQ3NP8kBhDWnTCH9N4Kkrjxk`, estado `READY`, en [Preview](https://paradise-f9amg7ew1-paradise-0f94.vercel.app/). La verificación remota por MCP obtuvo HTTP 200 en `/`, `/impacto` y `/registro`. `/publicaciones` y `/admin` devolvieron HTTP 500; los logs runtime del Preview anterior confirman `Supabase no está configurado`, y un segundo smoke al deployment actual obtuvo el mismo estado. No se configuró Supabase en Preview porque aún no hay un backend aislado disponible para ese ambiente. No se promovió este deployment a Production y los aliases Production existentes no se modificaron.

Para habilitar las rutas dinámicas del Preview, configura una base Supabase aislada para Preview y sus variables Auth/Storage adecuadas. No apuntes las pruebas de escritura de Preview a Production.

## SEO y ambientes

`src/app/sitemap.ts` solo devuelve URLs en Vercel Production. Incluye páginas públicas estáticas; no agrega catálogo dinámico hasta que pueda filtrar publicaciones publicables desde datos actuales. `src/app/robots.ts` permite rastreo en Production y referencia el sitemap; en desarrollo y Preview bloquea todo el rastreo. Cuenta, Auth y administración emiten `noindex`. El `metadataBase` y los canonical por ruta usan el helper de URL pública; evita configurar `NEXT_PUBLIC_SITE_URL` como localhost en Production.

El commit `2a0cbe6e2ce45a476b258de6e00152cc1e250c58` se desplegó como `dpl_2xuoAe4kjXadRsbzoGz32F1bA8kh` (`READY`). MCP confirmó `paradise-kappa-gray.vercel.app` como dominio Production verificado; ambos endpoints SEO respondieron HTTP 200 y sitemap/robots usan ese dominio. La configuración Auth/redirect previamente leída menciona `paradise-paradise-0f94.vercel.app`; no se cambió ni verificó Auth en este bloque, así que reconciliar hostnames queda pendiente antes de afirmar que Auth remoto funciona.

## Estado verificado el 2026-11-30

El commit `c7bb0e1d077cb80bff71934ce273940311357d09` llegó a `main` y Vercel Production `dpl_2cxzChgJSw5ekaacZ4cP5EuZH14J` terminó `READY`. El MCP Vercel listó las variables por nombre/destino sin descifrar secretos: `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` estaban asignadas a Production y Preview. Se actualizaron únicamente sus destinos para que ambas queden en Production; la lectura posterior lo confirmó. Preview no tendrá conexión Supabase hasta configurar una base aislada. Este cambio de variables no prueba Auth, CAPTCHA ni SMTP de Production.

El commit `3bf085cfdbff985d141f53b6c287362f6a023f9c` se desplegó como `dpl_A2jSg8wAyjUK3ZYXBLtsEaRDEwqs` y Vercel confirmó `READY`. El fetch MCP de `/impacto` devolvió HTTP 200 y el contenido de conteos; `/admin/eliminaciones` sirvió el login al visitante anónimo. Supabase CLI 3.4.0, autenticada localmente, pudo leer `config pull --remote=fqrzfulabbjvcdusrvhu --dry-run` sin modificar el proyecto ni archivos: Site URL remota `https://paradise-paradise-0f94.vercel.app/`; Redirect URLs incluyen el dominio principal y comodines de deployments, además de algunas rutas legacy. La política remota informa contraseña mínima de 6 caracteres y `secure_password_change=false`, mientras la configuración local exige 12 y `true`. El secreto CAPTCHA fue enmascarado; no se verificó SMTP ni el registro/correo real de Production. No aplicar `config push` global desde el archivo local, pues contiene URLs localhost y secretos por ambiente.

El 2026-11-29 se ejecutó y verificó el reset de los esquemas de aplicación del Supabase `fqrzfulabbjvcdusrvhu` con las 22 migraciones locales hasta `20261129191502`. Ya no existen sus tablas inmobiliarias; el conteo de usuarios Auth es 0. Storage conserva el bucket privado antiguo `property-images` con 18 objetos. El corte puede dejar inoperante el sitio inmobiliario que todavía dependa de esas tablas.

El 2026-11-29 se publicó `1399ecea3d62927cd23b7a4c909176f2492a6277` a `main`. Vercel creó el deployment de producción `dpl_J1yMrVwGXXkmJgaW2ZADeKW9qphW` y MCP confirmó `READY`. Una comprobación HTTP fue redirigida al login/SSO de Vercel; no se verificó una sesión autenticada ni el flujo de usuario.

Después se publicó `a3cc2528ad6f4419b9bd975724ea5df9d14f6389` a `main`; Vercel registró el deployment de producción `dpl_6rnhzsRTAkXtMC77VpvnLuCzMK4a` como `READY`. La comprobación HTTP siguió protegida por login/SSO.

El 2026-11-30 se publicó `7b3c00516115e37cbe3a45b1344c643025d81878` a `main`. El deployment `dpl_4UdsYpPuAadyHAN5MjnzXNrA1oaD` terminó `READY`; sus logs muestran Next.js 16.3.0, TypeScript y generación de 37 rutas completas. El fetch autenticado del MCP devolvió la portada y `/registro` con HTTP 200; se confirmó el campo “Confirma tu contraseña” y el widget hCaptcha. `/admin/sostenibilidad` redirigió a `/iniciar-sesion`, confirmando la guarda sin sesión, pero no se probó con un administrador autenticado. Auth/CAPTCHA/SMTP no se probaron contra Production.

El checkpoint documental `3420345b42d3bb9085a15dcb0ea95a9add4e5d1a` también se publicó a `main`; su deployment `dpl_5ofD73PMX1UgesDn3B8apvxBz7ug` terminó `READY` para Production.

El commit `6c8ea9b1e99723488e1a599f7fb51cd0d9ca5b70` se publicó por fast-forward a `main`; Vercel Production deployment `dpl_9Tu5zKdUFs55g7QmWmm3vmhzfhDa` quedó `READY` con ese SHA. El MCP Supabase confirmó el estado de esta migración de seguridad por separado; la build no equivale a comprobar Auth ni correo remotos.

El commit `6a7c2565617da2b5cdb2143613c91e7046de1599` se publicó por fast-forward a `main`; Vercel Production deployment `dpl_3itHzN56LSkTXZ2vN9Q1sJ7D8F1t` quedó `READY` con ese SHA. El build no reemplaza el smoke autenticado ni verifica configuración Auth/SMTP.

El 2026-11-29 se agregó `NEXT_PUBLIC_HCAPTCHA_SITE_KEY` al ambiente Production de Vercel. No se desplegó código. La configuración del proveedor y su secreto nuevo aún debe completarse en Supabase Auth Production después de rotar el secreto compartido accidentalmente.

## Separación pendiente

- Development usa la base local. Preview quedó sin URL ni clave pública de Supabase después de retirar esos dos destinos; configurar una base Preview aislada antes de habilitar funciones de cuenta allí.
- La base principal de Paradise usa el ref existente confirmado por el propietario. El push autorizado a `main` inició automáticamente el deployment vinculado de Vercel.
- Antes de publicar la app, completar las fases de validación, configurar Auth/SMTP/CAPTCHA por ambiente y comprobar el rollback.
- Revisar Site URL y Redirect URLs de Auth por ambiente.
- No mostrar valores secretos al inspeccionar variables.

## Variables de Auth

- Next.js recibe `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` y `NEXT_PUBLIC_HCAPTCHA_SITE_KEY` por ambiente. Son configuración pública del cliente.
- `SUPABASE_AUTH_CAPTCHA_SECRET` pertenece a la configuración de la CLI Supabase local (`supabase/.env.example`) y no al entorno público de Next.js. El secreto dummy está permitido solo en la pila local de pruebas. En cada proyecto remoto, configura hCaptcha y su secreto directamente en Auth > Bot and Abuse Protection; el secreto no va en Vercel, `.env.local` ni variables `NEXT_PUBLIC_`. Correo SMTP remoto sigue sin verificarse.
- `pnpm test:e2e:local` y `pnpm test:e2e:local:captcha-fail` verifican que el API objetivo sea `127.0.0.1:54321`, ocultan las claves generadas por la CLI y conservan el volumen de datos al reiniciar Auth. Next.js carga `.env.local` durante el build como parte de su mecanismo estándar; el helper no lo inspecciona ni modifica, y pasa las variables públicas necesarias explícitamente para que los tests usen la instancia local.
- hCaptcha local está verificado con pruebas E2E y claves oficiales de prueba. No se pudo verificar mediante MCP la configuración del proveedor/Secret Key de Supabase Auth Production ni SMTP; la presencia de Site Key en Vercel no acredita Auth.

## Verificación y retención

- `SUPABASE_SERVICE_ROLE_KEY`: secreto exclusivamente de servidor. Nunca usar `NEXT_PUBLIC_`; el cliente de servicio se importa desde módulos `server-only`.
- `PARADISE_DEPLOYMENT_ENV=production` y `PARADISE_IDENTITY_REAL_ENABLED=true` están configurados solo para Production; la función real también exige `VERCEL_ENV=production`. Preview y desarrollo no aceptan identificaciones. `PARADISE_IDENTITY_DEMO_ENABLED` sigue limitado a loopback y la demo solo acepta el checksum ficticio.
- `CRON_SECRET` está configurado como variable sensible únicamente para Production; no se leyó ni se expuso su valor. Como Vercel Hobby rechaza cron horarios, Supabase Production (`pg_cron` + `pg_net`) invoca `/api/internal/purge-verifications` cada hora; el mismo secreto se guarda en Supabase Vault y nunca en Git. La elegibilidad de eliminación comienza a las 24 horas y la purga vuelve a intentar errores.
- La migración `20261201003711` está aplicada a Supabase Production `fqrzfulabbjvcdusrvhu`. El bucket de identidades sigue privado y el chequeo posterior observó cero solicitudes/documentos/objetos. Falta observar el primer Cron remoto y un flujo autenticado con una cuenta real; no se usó documento de prueba en Production.
- Auth TOTP está habilitado en `supabase/config.jsonc` para pruebas locales; enrolamiento y reto de login se probaron localmente. Site URL, redirect URLs, factores y secretos de Production no se han cambiado ni verificado.

## Publicación

Antes de cada bloque publicado se revisan CI, logs, variables por ambiente, rutas críticas, rollback y destino exacto. El propietario autorizó desde el 2026-11-29 el push fast-forward de cada bloque funcional a `origin/main`; se verifica el SHA remoto antes de escribir y nunca se hace force push. El push a la rama conectada puede iniciar el deployment de producción de Vercel.

### Carga de imágenes de publicaciones

El Route Handler aplica un límite propio de 4 MiB + 64 KiB al multipart de una sola imagen, decodifica y vuelve a codificar el archivo antes de Storage. Esto se verificó en build y E2E local; no se ha comprobado contra límites, variables ni deployment de Vercel. Mantener Supabase de Preview aislado de Production y volver a verificar el flujo en un proyecto de prueba antes de habilitarlo en un ambiente remoto.

### Configuración administrativa de fotografías

La Fase 13 añade las migraciones locales `20261130043357` y `20261130044334`, registradas en Production como `20261130052254` y `20261130052258`; el límite inicial es 10. El catálogo ambiental `20261130053130` aparece como `20261130061258`. Ambas bases registran 55 migraciones al último inventario MCP. El deployment más reciente está descrito arriba y en PROGRESO.txt.

## CI con variables ausentes (2026-11-30)

GitHub Actions no recibe las variables de Supabase usadas por Vercel. Los layouts de cuenta y administración ahora se renderizan en cada solicitud y no intentan consultar Supabase durante prerender. El build local con `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` vacías pasó. El workflow de base compara tipos generados con `--schema public`. Production conserva sus variables configuradas; Preview sigue sin conexión Supabase.

Quality CI ejecuta un smoke Playwright de tres páginas públicas sin Supabase. Los E2E de registro, mensajería, pagos simulados y privacidad requieren la pila local y se ejecutan con `pnpm test:e2e:local`; el workflow público no acredita esas integraciones.
