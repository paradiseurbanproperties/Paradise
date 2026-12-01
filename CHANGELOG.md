# Changelog

## 2026-12-01 — Icono de marca unificado

- El SVG proporcionado sustituye la marca dibujada en `SiteBrand`, favicon, iconos PWA y Apple touch icon. Las variantes PNG se generaron desde el mismo SVG.
- Verificación: `pnpm lint`, `pnpm typecheck`, `pnpm build`, asset PNG inspeccionado y `git diff --check` PASS. Se confirmó que el SVG de raíz y `public/icons/favicon.svg` tienen el mismo SHA-256; no quedan las rutas del dibujo anterior.
- Publicado en `main` como `06ed3f1`; Vercel Production `dpl_DuNP8zXXQ6W69mUgorULxSwyrGBD` observado en BUILDING, sin esperar READY.

## 2026-12-01 — Tipografía clara en los paneles

- Los encabezados dentro de Mi cuenta y Administración usan DM Sans en estilo normal y pesos marcados; se conserva su tamaño, estructura y contraste. La fuente editorial se mantiene en páginas públicas.
- Verificación: detector Impeccable tipo (`[]`), `pnpm lint`, `pnpm build` y `git diff --check` PASS. El primer build falló al leer temporalmente `tsc --showConfig`; el reintento secuencial pasó sin cambios de configuración. Build conserva el aviso no fatal conocido de Node `module.register()`.
- Publicado en `main` como `6b3af23`; Vercel Production `dpl_8Nk4HmyFpgW3MNDMMHm4WZQ3izQk` observado en BUILDING, sin esperar READY.

## 2026-12-01 — Vista de dashboard para finanzas

- La ruta financiera reorganiza sus indicadores en un resumen de cuatro métricas, barras comparativas por categoría y vendedor, una lista de cinco operaciones recientes y el detalle tabular completo. Se conservan filtros, CSV y edición de la tasa.
- Los gráficos usan exclusivamente agregados ya devueltos por `admin_finance_report`; no se añadieron series o cifras de ejemplo. La copia indica que las comisiones son simuladas y que los cierres externos son declarados por los vendedores.
- Verificación: `pnpm lint`, `pnpm typecheck`, `pnpm build`, detector Impeccable y `git diff --check` PASS. No hubo vista autenticada disponible para captura; se conserva la limitación en PROGRESO.
- Publicado en `main` como `b21d971`; Vercel Production `dpl_HXLbbqhohdifHxYzrzQ5tFphkJxb` observado en BUILDING, sin esperar READY.

## 2026-12-01 — Iconos y animación para paneles

- Los encabezados de navegación se centran, aumentan de tamaño y peso y tienen una línea inferior fina. Cada destino de cuenta y administración lleva un icono SVG coherente; la lista aparece con una entrada breve escalonada y microinteracción sobre los iconos.
- Las estrellas de favoritos y valoraciones pasan de caracteres a SVG; el enlace a artículos cambia su pictograma de flecha a SVG.
- `pnpm lint`, `pnpm typecheck`, `pnpm build`, búsqueda de pictogramas, detector Impeccable y `git diff --check` PASS. Build conserva el aviso no fatal conocido de Node `module.register()`; se restauró `next-env.d.ts`.
- Publicado en `main` como `b6af389`; Vercel inició Production `dpl_6xp9BAHd8L3cX4yEi4rvyGemAQV9` (BUILDING, no se esperó READY).

## 2026-12-01 — Contraste monocromático en encabezados de panel

- Las etiquetas de sección y el título superior de los paneles usan fondo blanco con texto negro en claro y fondo negro con texto blanco en oscuro; conservan peso alto.
- `pnpm lint`, `pnpm build` y `git diff --check` PASS. Impeccable solo reporta la advertencia tipográfica ya existente sobre Instrument Serif. Se restauró `next-env.d.ts` tras generarlo el build.
- Publicado en `main` como `beea3c3`; Vercel inició Production `dpl_2Zr3rNhrF5Em4JubYDpmv4TL7cxB` (BUILDING, no se esperó READY).

## 2026-12-01 — Quitar subrayados y reforzar encabezados de panel

- Se eliminaron subrayados de enlaces y estados hover en la interfaz. “Mi cuenta” y “Administración” destacan con DM Sans en negrita, texto verde y fondo verde suave; las etiquetas superiores también ganan contraste.
- `pnpm lint`, `pnpm typecheck`, `pnpm build`, detector Impeccable y `git diff --check` PASS. No quedan reglas CSS de subrayado en `src/`.
- Publicado en `main` como `8fa85f0`; Vercel inició Production `dpl_F2e7dU6uMxDnSAoVbvKMr8ytT3Jh` (BUILDING, no se esperó READY).

## 2026-12-01 — Refinar los paneles de cuenta y notificaciones

- El CTA del estado vacío de notificaciones fija su color de texto para mantener el contraste. Los accesos del resumen de cuenta usan filas con superficie y una flecha en círculo, sin subrayados; la navegación lateral gana espacio y separación.
- `pnpm lint`, `pnpm typecheck`, `pnpm build`, detector Impeccable y `git diff --check` PASS. La revisión visual se basó en las capturas del propietario; no se cambió navegación ni comportamiento de datos.
- Publicado en `main` como `9a3350a`; Vercel inició Production `dpl_HQinaKt6sbXP3Dp3kwqK9MG2mEdp` (BUILDING, no se esperó READY).

## 2026-12-01 — Afinar la tipografía de las fichas

- Los títulos de artículo pasan a DM Sans con peso medio y los precios a DM Sans seminegrita, con cifras tabulares. El resto de páginas conserva su tipografía editorial.
- Verificación: `pnpm lint`, `pnpm typecheck`, `pnpm build` y `git diff --check` PASS. El primer intento de build no pudo leer la configuración de TypeScript; el reintento completó correctamente.
- Publicado en `main`; Vercel inició el deployment de Production `dpl_HFRBcSi7hTCkvBYAmSaFfUJSsd1B` (BUILDING, no se esperó READY).

## 2026-12-01 — Corregir recorte de artículo y avatar

- Aclarado el uso de imágenes en las fichas: la fotografía del artículo es cuadrada (1:1) y con esquinas rectas; la imagen de perfil de quien publica es circular junto a su nombre.
- `pnpm lint`, `pnpm typecheck`, `pnpm build` y `git diff --check` PASS. Sin datos ni servicios locales.

## 2026-12-01 — Reportes de mensajes y ajustes visuales

- La cola `/admin/reportes` ahora integra reportes abiertos de conversaciones. El flujo de Producción tenía un reporte abierto guardado que no aparecía porque la pantalla solo leía reportes de publicaciones.
- Se añadió una RPC protegida por permiso `moderation`+MFA AAL2 que expone solo el mensaje señalado, y una RPC de decisión con auditoría privada append-only y exclusión de autorrevisión.
- Las imágenes de artículos en las fichas son cuadradas; los avatares circulares corresponden a quien publica la ficha. La portada limita sus publicaciones recientes a ocho. Las acciones principales usan verde bosque con texto contrastado, los botones quedan por encima del contenido cercano y las superficies de categoría dan más presencia al acento.
- Se añadieron comprobaciones pgTAP para alcance, AAL2, lectura limitada al mensaje reportado y registro de decisiones; no se ejecutaron porque requieren datos sintéticos locales. `pnpm lint`, `pnpm typecheck`, `pnpm build` y `git diff --check` PASS. Impeccable solo marca la fuente Instrument Serif preexistente.
- Migración aplicada en Supabase Production `fqrzfulabbjvcdusrvhu` como versión remota `20261201044612`; metadatos confirmaron RPC ejecutables solo por `authenticated` (no `anon`), tabla de auditoría con RLS y sin lectura autenticada. El reporte abierto permanece en la cola. Commit `18d4c45976b7336a53915acd9c7c70a0a9cc75f6` publicado por fast-forward a `main`; Vercel Production `dpl_5P8oakpdqLULUdYpFxeq1XvbRsUA` se observó `BUILDING`, sin esperar `READY`.

## 2026-12-01 — Evitar error de Server Action al subir avatar

- Los registros de Vercel confirmaron dos POST de `/cuenta/perfil` al deployment actual con un ID de acción de una versión anterior. La causa fue version skew tras un nuevo deployment mientras la pantalla seguía abierta.
- La carga del avatar ya no depende de Server Actions: lee y actualiza `profiles.avatar_path` con la sesión Supabase del usuario, bajo el grant por columna y RLS de propietario ya existente. La carga/eliminación de archivos sigue en la policy de Storage que limita cada UID a su carpeta.
- `pnpm lint`, `pnpm typecheck`, `pnpm build` y `git diff --check` PASS. No se ejecutaron pruebas con escritura ni se cargaron fotos a Production. Publicación a `main` pendiente.

## 2026-12-01 — Encabezado simple y foto de perfil

- El encabezado público ahora ordena el control luna/sol, “Publicar artículo” y el icono de perfil. El icono abre “Mi cuenta” con sesión o login sin sesión; el cierre explícito queda dentro de la cuenta.
- `/cuenta/perfil` permite subir o reemplazar una foto JPG/PNG/WebP de hasta 2 MB. La imagen aparece en el inicio con sesión, en la cuenta, en el perfil público y junto a las publicaciones del vendedor.
- La carga usa la sesión autenticada y políticas actuales de Storage; el cliente actualiza `profiles.avatar_path` bajo grant por columna y RLS propietario. Sin cambios de esquema ni escrituras de datos realizadas por esta implementación.
- `pnpm lint`, `pnpm typecheck`, `pnpm build` y `git diff --check` PASS. El layout mantiene el encabezado utilizable si una sesión/identidad no está disponible; build completó sin configurar ni conectar Supabase local.
- Commit `c3f67c099160d51c250f79d27e7e905c09a6053d` publicado fast-forward a `main`; Vercel creó Production `dpl_8v4cFdn3MNSE7AAYEHrcqmLxhwB8`, observado en `BUILDING` (`https://paradise-dcx03kdgg-paradise-0f94.vercel.app`). No se esperó a `READY`.

## 2026-12-01 — Paleta neutra con acento verde

- Publicado por fast-forward a `main` como `b97186fa55ef98faf6a1c091e2a20845bd94d3c3`. Vercel creó el deployment Production `dpl_G1XjhqPUPZUu616oEZ6aa8vWWnJG`, observado en `BUILDING`; no se esperó a `READY`.

- Se cambió el azul marino por una base de blanco, negro y grises; un verde bosque sobrio queda reservado para acentos, foco y navegación activa. En modo oscuro se usa un verde claro de contraste, sin tonos pistache.
- `pnpm lint`, `pnpm build` y `git diff --check` PASS. Contraste medido: texto 14.89:1 claro/15.32:1 oscuro; acento 7.27:1/6.80:1. El build mantiene el aviso preexistente de Node `module.register()`.

## 2026-12-01 — Paleta formal azul marino y neutros

- Reemplazada la paleta violeta/lavanda/azafrán por azul marino, blanco y grises sobrios en modo claro y oscuro. Se mantienen los roles semánticos de éxito, advertencia y error.
- Se conservan los estados activos, la navegación y las animaciones ya implementados en los paneles.
- `pnpm lint`, `pnpm build` y `git diff --check` PASS; contraste de texto y acciones principales supera 4.5:1 en ambos temas.

## 2026-12-01 — Paleta nueva y orientación en paneles

- Remapeada la paleta global de claro/oscuro a tinta berenjena, lavanda fría y azafrán mediante primitivas y tokens semánticos; se conservaron colores semánticos independientes para error, éxito y advertencia.
- Cuenta y Administración usan un componente compartido de navegación que marca la ruta actual con `aria-current="page"`, color de alto contraste y transición breve. Las rutas anidadas seleccionan la opción más específica.
- Añadida una entrada breve para el contenido de cada panel y transiciones para acciones y navegación. `prefers-reduced-motion` mantiene la interfaz sin movimiento espacial.
- No se modificaron el flujo de verificación, los datos ni los permisos. La solicitud de identidad de la cuenta admin sigue requiriendo un segundo revisor.
- Lint, typecheck, build y diff check pasan. Los pares principales de texto y navegación superan 4.5:1 en ambos temas. Impeccable detect solo marca Instrument Serif, ya existente. La vista autenticada queda pendiente de inspección del propietario en Production.

## 2026-12-01 — Estado claro para autorrevisión de identidad

- La cola de identidad ahora explica que una persona administradora no puede revisar su propia solicitud. Para ese caso oculta la imagen privada y la acción de decisión; indica que debe intervenir otro revisor activo, confirmado, con alcance `verification` y MFA AAL2.
- Cuando faltan datos de una solicitud ajena, el botón declara que no hay datos disponibles en vez de parecer que está cargando; el cursor de controles deshabilitados ya no indica espera.
- La guía administrativa documenta cómo asignar un revisor delegado. Producción confirmó mediante agregados de solo lectura una solicitud propia pendiente y ningún revisor alternativo elegible. No se leyeron datos personales, no se asignaron permisos y no se modificó el esquema.
- `pnpm lint`, `pnpm typecheck`, `pnpm build`, `git diff --check` e Impeccable detect (`[]`) PASS. No se realizó una sesión autenticada ni se ejecutaron pruebas con escrituras.

## 2026-11-30 — Artículos recientes, impacto y contacto

- La portada obtiene hasta 10 artículos visibles más recientes desde la vista pública del catálogo. Se actualiza en cada visita/recarga y muestra menos cuando hay menos disponibles; las imágenes usan URLs firmadas breves y se conservan los controles de favoritos.
- Se amplió el área de Impacto con explicación sobre reutilización y límites de los indicadores, sin convertir el peso o una venta en emisiones/residuos evitados.
- Las fichas de publicación ahora muestran “Contactar al vendedor” junto al precio y enlazan al formulario de conversación existente.
- Producción Supabase respondió con 2 artículos visibles en consulta de solo lectura. `pnpm lint`, `pnpm typecheck`, `pnpm build` y `git diff --check` PASS; no hubo pruebas con escritura ni cambios de datos o esquema.

## 2026-11-30 — Pulido visual de la experiencia

- La portada ahora usa el acento terracota existente para destacar el concepto, presenta la foto del taller con una entrada breve y añade navegación por categorías en chips legibles. Los tres pasos tienen una jerarquía numérica; no se agregó contenido de catálogo ni métricas.
- Botones, enlaces y fotos de artículos tienen respuesta de hover/toque más clara. Las tarjetas del catálogo muestran la imagen, precio y metadatos dentro de una superficie definida; el foco de teclado queda fuera del recorte de la imagen.
- `prefers-reduced-motion` desactiva la entrada animada; se mantiene el sistema de bosque/crema/salvia y sus roles semánticos.
- Revisé la portada de Production en escritorio 1440 px y móvil 390 px. No recorrí cuenta/admin autenticados ni el catálogo con listings. `pnpm lint`, `pnpm typecheck`, `pnpm build`, `git diff --check` PASS; detector Impeccable sin hallazgos. Sin cambios a datos, API, Supabase o Vercel.

## 2026-11-30 — Verificación de identidad en Production

- Production captura nombre completo, fecha de nacimiento, domicilio e imagen mediante consentimiento explícito. Los datos viven fuera del perfil, bajo esquema privado y acceso admin+AAL2 auditado.
- La demo local continúa limitada al fixture ficticio. No hay OCR ni reconocimiento facial. Documento y campos se programan para purga 24 horas después de la decisión; Supabase `pg_cron` + `pg_net` llama cada hora el endpoint autenticado de Vercel.
- Migración `20261201003711` y bucket privado verificados en Supabase Production. Variables de habilitación y secreto de Cron configuradas solo para Production. Sin solicitudes ni documentos reales de prueba.
- `pnpm lint`, `pnpm typecheck`, `pnpm build` pasan. Falta observar el primer Cron remoto y que el propietario pruebe el flujo con su propia sesión.

## 2026-11-30 — Scheduler de retención para Vercel Hobby

- El primer deployment de identidad falló porque Vercel Hobby no admite cron horario. Se eliminó `crons` de `vercel.json` y se trasladó la programación horaria a Supabase Production con `pg_cron` y `pg_net`; el endpoint protegido y la elegibilidad de purga a 24 horas se mantienen.
- `CRON_SECRET` se rotó como valor sensible Production-only de Vercel y se guardó también en Supabase Vault, sin exponerlo. La migración incremental `20261201020000_schedule_verification_purge_in_supabase.sql` instala las extensiones y el job.
- Migración `20261201020000_schedule_verification_purge_in_supabase` aplicada a Production. MCP confirmó `pg_cron` y `pg_net` activos, el secreto nombrado en Vault y el job `paradise-purge-verifications` activo con horario `0 * * * *`. No se invocó manualmente el endpoint ni se modificaron documentos.
- El deployment inicial `dpl_54VDDPid5L1nhkbXxqSusSvMQppq` falló porque Vercel Hobby rechaza cron horario; `vercel.json` ya no solicita Cron de Vercel. Commit `aed7a246114124692f6d549894d4a9ce13908d62` se publicó por fast-forward a `main`; Vercel creó el Production `dpl_7wXoSfUwHprkxUFt4eS1PqHjpjp7`, observado en `BUILDING`. No se esperó `READY`, según la preferencia del propietario.

## 2026-11-30 — Acceso visible al panel admin

- Las cuentas con rol global `admin` ahora ven “Panel de administración” en `/cuenta`; el acceso abre `/admin`, que conserva sus controles de correo confirmado, estado activo y MFA AAL2. Publicación pendiente.

## 2026-11-30 — Bucle entre login y cuenta para admin

- `getCurrentIdentity()` ya no asume que cada cuenta tiene una sola fila de rol. Busca el rol global `admin` de forma específica y conserva `user` como rol base cuando esa fila no existe.
- La causa se confirmó en Production: la cuenta admin tiene los roles `user` y `admin`; `.maybeSingle()` sobre ambas filas rompía la carga del perfil y producía un ciclo de redirección. `pnpm lint`, typecheck (repetido después del build) y build pasan. Commit `b9fb956` llegó a `main`; Vercel Production `dpl_Ayg2oQsEaVV9p9wPuJA7AMa7qkvX` quedó `READY`. Los checks de GitHub siguen en curso; queda validar una sesión autenticada del propietario.

## 2026-11-30 — Bootstrap del primer administrador global en Production

- Se otorgó el rol `admin` a la cuenta Production que indicó el propietario, después de comprobar correo confirmado, cuenta activa y ausencia previa de administradores globales. La verificación posterior confirmó un solo admin global.
- El rol queda creado en PostgreSQL; no se cambió contraseña ni se abrió una sesión. Para usar `/admin`, la cuenta debe iniciar sesión y completar MFA AAL2.
- La aplicación no ofrece una acción para asignar el rol global y su bitácora no tiene un evento específico para este bootstrap. La operación privilegiada y su timestamp quedaron anotados en PROGRESO; no se escribió un evento de tipo distinto en otra bitácora.

## 2026-11-30 — Estado de sesión en navegación pública

- El encabezado consulta la sesión verificada de Supabase: las sesiones vigentes ven “Mi cuenta” y “Cerrar sesión”; visitantes ven “Iniciar sesión”. La página de inicio de sesión redirige las sesiones vigentes al destino interno solicitado.
- Se actualizó la guía administrativa: el rol global requiere un bootstrap privilegiado y auditado; `/admin/permisos` solo gestiona permisos delegados.
- `pnpm lint`, `pnpm typecheck`, `pnpm build` y `git diff --check` PASS. Commit `dcbc495` llegó a `main`; GitHub status success y Vercel Production `dpl_QEidsRYZfyjUp2L55Ng8Sy6wxMJo` `READY`. `/`, `/publicaciones` y `/iniciar-sesion` respondieron HTTP 200; el smoke anónimo mostró el enlace de inicio de sesión esperado. El recorrido con una sesión real aún no se verificó.
- Sin cambios a Supabase, Auth, roles ni datos de negocio. `/admin/permisos` es para alcances delegados; el rol global requiere un bootstrap privilegiado y auditado.

## 2026-11-30 — Smoke del último Preview

- El último commit publicado `5693ccd` construyó correctamente en Vercel Preview como `dpl_3qu8xQ3NP8kBhDWnTCH9N4Kkrjxk` (`READY`). El smoke MCP confirmó `/`, `/impacto`, `/registro` en HTTP 200; `/publicaciones` y `/admin` siguen en HTTP 500 al faltar la configuración Supabase del ambiente. Production sigue sin cambios.
- README y `docs/DEPLOYMENT.md` ahora apuntan al Preview más reciente.

## 2026-11-30 — Preview y diagnóstico de backend aislado

- Vercel creó `dpl_ELR6CxXbWQvRa5C2XEqTLH8sB5y6` para `redesign/paradise-circular`; estado `READY`. La portada, `/impacto` y `/registro` respondieron HTTP 200. Runtime logs confirman que `/publicaciones` y `/admin` fallan porque Preview no tiene Supabase configurado. No se conectó a Production.
- Se documentó el estado en README y `docs/DEPLOYMENT.md`. Production no se promovió ni cambió.
- La cuota de Podman no es espacio general del disco: `/proc/key-users` muestra el UID local en `201/200` keyrings. Un contenedor desechable también falla en `crun join keyctl`; `sudo sysctl` no está disponible en la sesión. No se detuvo el stack existente ni se vaciaron keyrings.

## 2026-11-30 — Manual de proyecto

- Se reescribió `README.md` como manual de Paradise Circular: propósito, recorridos de usuario y administración, arquitectura, responsabilidades por directorio, desarrollo local, comandos, pruebas, seguridad y límites de los pagos e indicadores ambientales.
- Se corrigieron las instrucciones para reflejar el worktree de rediseño sin `.env.local` y el bloqueo actual del backend aislado. No se afirma que esta rama haya verificado Supabase, Vercel o GitHub Actions de forma remota.
- Commit `ad96365` publicado a `origin/redesign/paradise-circular`. Se confirmó creación de la rama remota; `main` y Production no cambiaron.

## 2026-11-30 — Puerto de vista local actualizado a Circular

- `localhost:3000` estaba sirviendo Next desde el worktree antiguo en la rama `redesign/paradise-inmobiliaria`; Playwright confirmó la portada “Propiedades para vivir”. Se detuvo solo el servidor local antiguo, sin editar sus archivos, y se inició la aplicación de la rama `redesign/paradise-circular` en ese puerto. La respuesta verificada ahora es `Paradise | Economía circular | Paradise`, HTTP 200.

## 2026-11-30 — Catálogo, perfil y validación de accesibilidad

- Se refinó el lenguaje visual del catálogo, ficha y perfil para utilizar imágenes protagonistas, líneas finas y menos superficies de tarjeta. Estos estilos quedan IMPLEMENTADOS, pero la revisión visual de datos sigue pendiente por falta de una DB local segura.
- Recuperación de contraseña revisada a 390 px. Términos de uso se actualizó para describir correctamente mensajes/ofertas/transacciones de demostración y pagos simulados.
- Se actualizó el test E2E desfasado al titular Circular y se estabilizó su cambio de tema. Dos pruebas Playwright focales pasan 2/2: portada+axe WCAG AA en ambos temas, y política pública/versionada accesible desde el footer. Lint, build, typecheck y diff check pasan.
- Una pila Supabase temporal con project_id y puertos propios no inició porque Podman devolvió `Disk quota exceeded` antes de crear contenedores o volúmenes. El stack compartido sigue excluido por registrar consultas del dominio inmobiliario.

## 2026-11-30 — Términos y revisión de páginas legales

- Se corrigieron los Términos de uso: reflejan publicación, mensajería, ofertas y operaciones académicas ya implementadas, y aclaran que pagos, reembolsos y liquidaciones son simulados. Las páginas de términos, privacidad y política de publicaciones respondieron en Playwright a 390 px; términos también a 1440 px. No se habilitaron operaciones reales.
- Supabase local: los logs del stack visible contienen consultas `properties`/`site_settings` de una sesión inmobiliaria; aunque REST responde en loopback, esta rama no se conectará a ese stack compartido. Sin `.env.local`, CLI Supabase ni configuración local aislada en el worktree.

## 2026-11-30 — Revisión visual de impacto y acceso

- La página de impacto recibe una composición editorial con conteos, tablas accesibles, estados vacíos explícitos y explicación metodológica; las capturas Playwright cubren 390/1440 px en tema claro y oscuro. `/iniciar-sesion` también se revisó a 390 px en ambos temas. El catálogo responde HTTP 500 sin `.env.local`; Podman tiene servicios Supabase locales marcados `unhealthy`, y el CLI/config del proyecto no están disponibles en este worktree. No se añadieron anuncios ficticios ni se usó Supabase remoto.
- Lint, build, typecheck secuencial y `git diff --check` pasan. Sin cambios de negocio, DB, Auth, endpoints ni servicios remotos.

## 2026-11-30 — Inicio del rediseño UI/UX Paradise Circular

- Se documenta una dirección de marca «Objetos con historia» en `DESIGN.md` y producto en `PRODUCT.md`. Se añade una foto editorial conceptual local en WebP y fuentes DM Sans/Instrument Serif autohospedadas.
- La portada ahora prioriza búsqueda, catálogo, publicación e impacto con contenido real; la navegación pública se rehízo. Las vistas de cuenta y administración tienen navegación lateral/compacta compartida con permisos existentes intactos. Se actualizaron tokens para claro/oscuro y estilo global de formularios, cards y datos.
- Playwright confirmó `/` y `/registro`; baseline, capturas claras/oscuras y la matriz de 14 viewports están en `output/playwright/redesign/`. No hay overflow a 360/390/768/1024/1280/1440/1920. La portada no muestra artículos de ejemplo. Registro muestra «Confirma tu contraseña»; hCaptcha no está configurado y no se envió el formulario.
- Contraste de pares principales entre 5.87:1 y 14.36:1. `pnpm typecheck`, `pnpm lint`, `pnpm build` y `git diff --check` PASS; Next genera `/` dinámicamente para leer categorías actuales. Sin cambios de DB/migraciones/backend/servicios remotos, ni commit/push/deploy.

## 2026-11-30 — Participación ambiental en flujo de compra F14/F18

- El E2E de pago ahora verifica en las cuentas compradora y vendedora la venta reutilizada completada con 2,500 g declarados, sin duplicar la compra/venta y manteniendo CO₂, agua y residuos no disponibles. `pnpm test:e2e:local -- e2e/payments.spec.ts` PASS 1/1 en 22.4 s sobre loopback/Mailpit; verifica exactamente 1 compra y 1 venta en las cuentas respectivas. No hubo datos remotos.

## 2026-11-30 — Manifest instalable F17

- Se agrega `manifest.webmanifest` con nombre, idioma, colores e iconos Paradise de 192 y 512 px; el navegador puede instalar la app en modo standalone. Se conserva el comportamiento en línea sin cachear rutas privadas. `pnpm typecheck` y `pnpm build` PASS; Next incluye la ruta del manifest.

## 2026-11-30 — Criterio metodológico de impacto F14

- Se documentó por qué una venta reutilizada no demuestra por sí sola producción desplazada ni emisiones evitadas. EPA WARM v16 y un estudio revisado por pares se usan como guía sobre escenarios, uso y sustitución, no como factores trasladables a México. CO₂, agua y residuos/materiales evitados siguen no disponibles hasta respaldar una metodología local aplicable. Sin cambios de código, migraciones o datos.

## 2026-11-30 — Métrica agregada de vistas y ventas F16

- Las páginas públicas incrementan un contador por producto y hora UTC, sin identificar visitantes ni contar vistas del propio vendedor. El panel admin muestra vistas de detalle, ventas internas completadas y el cociente en 7/30/90 días; la etiqueta aclara que son solicitudes, no personas únicas.
- Migración `20261130135546_admin_listing_detail_view_metrics.sql`, aplicada a Production como `20261130135910` (66 migraciones). pgTAP focal `admin_finance_reporting.test.sql` PASS 133 aserciones; la prueba de contrato posterior PASS 13/13; typecheck, lint y build PASS. Production confirma RLS y grants, sin eventos remotos.

## 2026-11-30 — Cierre voluntario de cuenta F15 (local)

- Se implementa confirmación `CERRAR`, bloqueo de nuevas operaciones abiertas, anonimización del perfil, archivo de publicaciones, redacción de mensajes, revocación de verificación y limpieza privada de assets. Supabase Auth usa soft-delete server-only; el historial comercial/auditoría se conserva. La cola AAL2 puede reintentar procesos incompletos.
- Migraciones locales aplicadas en localhost y en Production vía MCP como versiones `20261130134637`, `20261130134708` y `20261130134719`. No se procesaron usuarios ni assets remotos. pgTAP focal 20/20; typecheck, lint y build PASS. La prueba no llama APIs reales de Storage/Auth Admin.
- El primer pgTAP detectó incompatibilidad del alias con el formato de username; se corrigió con migración posterior forward-only. `db lint` pasa con tres warnings existentes de variables no utilizadas en otras funciones.
- Publicado como `5410feb` fast-forward a `main`. GitHub Quality/Database PASS y Vercel Production READY para el SHA. No se hizo smoke autenticado.

## 2026-11-30 — Inicio de SEO técnico F17

- Se agregan sitemap.xml y robots.txt. Sitemap solo publica portada, catálogo, impacto y documentos públicos; robots bloquea cuenta, administración, Auth y API, y deja `Disallow: /` en local/Preview. Canonical ahora se define por ruta pública para evitar que páginas hijas hereden la portada. Cuenta y Auth quedan con noindex. Lint, typecheck y build PASS; GitHub Quality PASS, deployment Production READY y smoke de ambos endpoints HTTP 200.
- El checkpoint documental `01232b4` también tiene Quality/Database PASS y deployment Production `READY`; el smoke corresponde al deployment funcional `2a0cbe6`.

## 2026-11-30 — Reconciliación del panel por categoría

- El pgTAP del reporte financiero ahora verifica que ventas e importe bruto por categoría suman los totales del dashboard en el periodo y excluyen cierres externos. Validación focal 118/118.

## 2026-11-30 — Revisión del ciclo de eliminación de cuentas

- El inventario de F15 encontró referencias de historial financiero/auditoría `ON DELETE RESTRICT`. Se mantiene la cola de solicitudes como revisión pendiente; diseñar primero una clausura/anonymización verificable que preserve la trazabilidad antes de ejecutar borrados de Auth.

## 2026-11-30 — Fixture del dashboard F16 actualizado

- Quality de `ede6a15` señaló que el fixture válido de contrato no incluía los tres campos añadidos al resumen de ventas. El fixture quedó alineado; prueba focal 12/12 y typecheck PASS.

## 2026-11-30 — Ventas del panel por periodo y categoría

- El panel F16 muestra cantidad de ventas internas completadas y volumen bruto en ventanas de 7/30/90 días, desglosados por snapshot de categoría. Migration `20261130130426`; aplicada a Production. Typecheck/lint PASS; build pendiente al registrar.

## 2026-11-30 — Avisos privados de disputas

- Se generan notificaciones in-app al abrir y resolver casos. Comprador y vendedor las consultan en `/cuenta/notificaciones`, pueden marcar sus avisos como leídos y ven el contador total en su cuenta. No se copia la descripción privada. Migración local `20261130080821`, remota `20261130081104`; pgTAP 110/110, typecheck/lint/build PASS.

## 2026-11-30 — CI sin backend local para smoke público

- Quality ejecuta tres E2E públicos (portada, tema, axe, responsive y política) en el build sin Supabase. Los E2E comerciales que crean cuentas se reservan para `pnpm test:e2e:local`, que levanta una pila aislada. Los tres E2E públicos pasaron localmente.

## 2026-11-30 — Corrección de CI en rutas privadas y tipos

- Los layouts de cuenta y administración se renderizan por solicitud para evitar prerender sin variables Supabase en GitHub Actions. El workflow DB genera tipos solo del esquema `public`, igual que el archivo versionado. Build sin variables, comparación de tipos y lint/typecheck locales pasaron; CI remota queda pendiente del próximo push.

## 2026-11-30 — Peso declarado en impacto circular

- Los resúmenes público y personal muestran gramos aproximados declarados en artículos de ventas internas completadas y el número de artículos con peso. Si no hay peso, muestran “No disponible”. Esta cifra no se presenta como residuos evitados. Migración local `20261130080002`, remota `20261130080112`; pgTAP focal 100/100.

## 2026-11-30 — Visibilidad compartida de disputas

- Ambos participantes de una venta interna ven el mismo caso y su resolución desde `/cuenta/disputas`. La tabla sigue privada y la RPC limita lectura a comprador y vendedor. Migración local `20261130075741`, remota `20261130075822`; pgTAP focal 96/96.

## 2026-11-30 — Cola y decisión administrativa de disputas

- `/admin/disputas` muestra casos abiertos a moderación con MFA AAL2 y excluye las operaciones propias. La decisión queda en el caso y su evento; no modifica venta, pago ni comisión. Migraciones locales `20261130075110` y `20261130075200` (remotas `20261130075310` y `20261130075311`). La segunda corrige el título mostrado sin editar la migración ya aplicada. PgTAP focal 93 aserciones, lint/typecheck/build PASS.

## 2026-11-30 — Inicio de disputas transaccionales

- Una venta interna pagada o completada admite un caso privado mediante `open_transaction_dispute`; se conserva motivo, descripción y evento de apertura. Los reintentos usan el caso abierto existente. La transacción, pago y comisión no cambian al abrirlo.
- `/cuenta/disputas` ofrece formulario y lista básica para la persona que abrió el caso. Migración local `20261130074438`, remota `20261130074541`. PgTAP focal financiero 1 archivo/80 aserciones PASS; lint, typecheck y build PASS. Resolución administrativa y E2E del formulario quedan pendientes.

## 2026-11-30 — Lectura de Auth remoto y smoke Vercel

- Supabase CLI autenticada confirmó acceso de solo lectura al proyecto `fqrzfulabbjvcdusrvhu`; `config pull --dry-run` no modificó archivos. Auth Site URL apunta a `https://paradise-paradise-0f94.vercel.app/` y tiene Redirect URLs de la app, junto con algunas rutas legacy. Minimum password length remoto es 6 y secure password change remoto está desactivado; la app valida al menos 12 caracteres localmente.
- El secreto CAPTCHA se entregó enmascarado por la CLI; no se comprobó su valor ni SMTP/entrega de correo. El deployment Vercel `dpl_A2jSg8wAyjUK3ZYXBLtsEaRDEwqs` para `3bf085c` quedó READY. Fetch MCP: `/impacto` HTTP 200 con conteos y aviso de estimaciones no disponibles; `/admin/eliminaciones` mostró login sin sesión.

## 2026-11-30 — Variables Vercel por ambiente

- Vercel MCP confirmó `c7bb0e1` desplegado en Production como `dpl_2cxzChgJSw5ekaacZ4cP5EuZH14J` en estado READY.
- `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` estaban asignadas a Production y Preview; se editaron solo sus destinos para dejarlas en Production. El MCP leyó de nuevo ambas como `target=[production]`, sin descifrar valores. Preview queda sin conexión Supabase hasta disponer de un entorno aislado.
- Supabase MCP no expone configuración de Auth/CAPTCHA/SMTP; la presencia de la Site Key en Vercel no acredita que registro y correo remotos funcionen.

## 2026-11-30 — Cola administrativa de solicitudes

- `admin_list_account_deletion_requests` devuelve una lista paginada de solicitudes pendientes con nombre público, sin correo ni documentos; exige permiso de cuentas y MFA AAL2. `/admin/eliminaciones` muestra la cola de solo lectura.
- Migración local `20261130073249`, remota `20261130073348`. PgTAP focal 1 archivo/19 aserciones PASS; lint, typecheck y build PASS. La primera ejecución focal contó historiales anónimos retenidos de un E2E previo; el test se acotó a sus fixtures y pasó.

## 2026-11-30 — Solicitud de eliminación de cuenta

- Se añadieron solicitudes privadas de eliminación con estados, historial de eventos, RPC idempotente para solicitar y RPC para cancelar. La página `/cuenta/seguridad` muestra el estado; ninguna acción borra la cuenta automáticamente.
- La primera prueba E2E encontró que el trigger de auditoría impedía anonimizar el actor al limpiar un usuario. La migración siguiente permite únicamente ese cambio de FK y mantiene los demás campos del evento inmutables. Se limpió la cuenta ficticia restante.
- Migraciones locales `20261130072526` y `20261130072900`, remotas `20261130072646` y `20261130072924`. PgTAP focal 1 archivo/16 aserciones PASS; E2E local focal 1 PASS con descarga, solicitud y cancelación; lint/typecheck/build PASS.

## 2026-11-30 — Corrección y verificación de exportación

- La prueba autenticada reveló HTTP 503 porque `reviews` no concede SELECT directo. `get_my_reviews_for_export` devuelve solo las opiniones escritas por la sesión y conserva la publicación diferida de reseñas. Migración local `20261130072037`, remota `20261130072114`.
- PgTAP focal de reputación 1 archivo/79 aserciones PASS. E2E focal con dos cuentas ficticias: 1 PASS; comprobó descarga 200, rechazo 401, `no-store`, perfil/consentimientos propios y ausencia de la otra cuenta. Build incluido en el arnés E2E PASS.

## 2026-11-30 — Descarga inicial de datos de cuenta

- Se añadió `GET /api/cuenta/datos` y un enlace en Seguridad de la cuenta para descargar datos principales de la propia persona en JSON. Consultas con cliente SSR y RLS, límite de 5,000 filas por sección, sin binarios ni Service Role.
- El build, lint y tipos pasaron. Una petición sin sesión devolvió HTTP 401 con `private, no-store`. La prueba autenticada se completó en el bloque siguiente. Se actualizaron textos de privacidad y guía de usuario que describían ofertas como futuras.

## 2026-11-30 — Impacto personal y páginas de conteo

- `get_my_circular_impact_summary()` calcula compras, ventas y participación por tipo de circularidad solo para la sesión autenticada; excluye cierres externos. Migración local `20261130070629`, remota `20261130070711`.
- Las páginas `/impacto` y `/cuenta/impacto` muestran conteos reales y declaran no disponibles las estimaciones sin factores. Se añadió navegación básica y se actualizó el texto de la portada para reflejar los flujos existentes.
- PgTAP focal 1 archivo/72 aserciones, lint, typecheck y build Next.js de 39 páginas estáticas generadas: PASS. No se ejecutaron pruebas de escritura sobre Production.

## 2026-11-30 — Conteos ambientales reales

- Añadida `get_circular_impact_summary()`: agrega transacciones internas completadas una sola vez y ofrece conteos de artículos reutilizados/restaurados, categorías y meses UTC. Excluye cierres externos y estados no completados; no infiere CO₂, agua ni residuos sin factores aprobados.
- Migración local `20261130070051_public_circular_impact_summary.sql`, registrada en Paradise Supabase como `20261130070157`. Prueba focal pgTAP 1 archivo/66 aserciones PASS. Lectura MCP en Production devuelve cero conteos y listas vacías; no se insertaron datos.

## 2026-11-30 — Auditoría de RPC públicas

- Auditadas en Production las tres funciones `SECURITY DEFINER` con `EXECUTE` para `anon`: `get_public_platform_identity()`, `is_public_listing_seller_verified(uuid)` y `search_marketplace_nearby(...)`. Las tres fijan `search_path=''`; identidad devuelve nombre/eslogan/correo oficial y búsqueda devuelve IDs y distancia entera, con radio, coordenadas y página acotados.
- La prueba negativa reveló que el helper de distintivo podía devolver el estado de verificación de un artículo activo cuya categoría fue retirada. Una nueva migración exige que la categoría esté activa, además de que la publicación esté activa. Se aplicó localmente y a Supabase Production: local `20261130064409`, remoto `20261130064514`.
- PgTAP completo: 22 archivos/1,062 aserciones PASS; suites focales: 3 archivos/96 aserciones PASS. Sin datos comerciales, cuentas, Storage ni configuración Auth modificados.

## 2026-11-30 — Matriz de seguridad para reputación pública

- Revisadas en Production las vistas `public_profile_reviews`, `public_profile_review_stats` y `public_profile_transaction_stats`: propiedad `postgres`, `security_barrier=true`, grants SELECT explícitos a `anon`/`authenticated`, filtros de estado comercial y proyección sin email ni IDs de cuenta/transacción.
- Confirmado que los roles API no tienen SELECT directo sobre `reviews`; las tablas transaccionales restringen lecturas autenticadas a sus participantes por RLS. Se mantuvieron las vistas `SECURITY DEFINER` porque sirven proyecciones públicas estrechas sobre esas tablas privadas; los avisos del advisor permanecen y la auditoría F18 general sigue pendiente.
- Extendida `transaction_reviews_reputation.test.sql` con denegación de tablas fuente a `anon` y terceras personas, lectura de vistas públicas y comprobaciones de columnas/barreras.
- `pnpm dlx supabase@3.4.0 test db`: 22 archivos/1,058 aserciones PASS. Sin migración ni escritura remota.

## 2026-11-30 — Catálogo de factores ambientales y verificación hCaptcha local

- Añadido `/admin/sostenibilidad` con catálogo versionado de factores, referencias HTTPS, metodología, alcance e incertidumbre. Proponer, aprobar, rechazar y retirar requiere admin+AAL2; la aprobación requiere una segunda persona y queda auditada. No se cargaron factores ni se habilitaron métricas ambientales.
- Migración `20261130053130_environmental_factor_catalog.sql` aplicada a Supabase Production como `20261130061258`; crea cinco tablas `private` con RLS y sin grants directos. Los RPC comprueban permisos en PostgreSQL. No se editaron ni reiniciaron migraciones anteriores.
- Migrado Auth de registro/login/recuperación de Turnstile a hCaptcha. El E2E usa el passcode oficial solo en origen loopback y valida el rechazo del token falso con Auth local; no comprueba configuración remota.
- Verificación local: lint, typecheck, 28 archivos/126 pruebas Vitest, 22 archivos/1,043 checks pgTAP, E2E local 9 PASS/1 SKIP intencional y E2E CAPTCHA inválido 1 PASS. `db lint` termina con exit 0 y conserva tres avisos `extra` preexistentes.
- Commit `7b3c00516115e37cbe3a45b1344c643025d81878` publicado por fast-forward a `main`. Deployment Production `dpl_4UdsYpPuAadyHAN5MjnzXNrA1oaD` quedó `READY` con build de 37 rutas. La portada y `/registro` respondieron 200; el formulario contiene confirmación de contraseña y widget hCaptcha. `/admin/sostenibilidad` redirigió a login sin sesión. No se probó signup ni autenticación remota; SMTP y hCaptcha Auth Production siguen sin verificar.

## 2026-11-29 — Migración local de Auth a hCaptcha

- Se reemplazó el widget Turnstile por hCaptcha en registro, login y recuperación; Supabase Auth local ahora declara `provider: "hcaptcha"`.
- El helper local usa claves oficiales de prueba. Su validación E2E quedó registrada en el bloque 2026-11-30; Auth remoto continúa sin comprobarse.
- La Site Key pública de hCaptcha aparece en el ambiente Production de Vercel. Configuración de Auth y correo remoto sigue pendiente; no se consultaron valores secretos.

## 2026-11-29 — Push a main y sincronización de producción

- Se publicaron por fast-forward los commits `3cc54b3` y `1399ece` a `origin/main`; el SHA remoto quedó verificado en `1399ecea3d62927cd23b7a4c909176f2492a6277`.
- El push inició automáticamente el deployment de producción Vercel `dpl_J1yMrVwGXXkmJgaW2ZADeKW9qphW`, confirmado `READY` para el mismo SHA. La respuesta HTTP de las rutas públicas fue redirigida a login/SSO de Vercel, por lo que el render de usuario no quedó comprobado.
- Se verificó Supabase Production `fqrzfulabbjvcdusrvhu` y se aplicaron las dos migraciones que faltaban para empatar el esquema local de 47 migraciones. La configuración inicial quedó en 10 imágenes, RLS activa, lectura autenticada y sin lectura anónima. No se reinició la base ni se modificaron Auth, Storage, variables o datos de negocio.

## 2026-11-29 — Fase 13, límite configurable de fotografías

- Se añadió `/admin/configuracion/publicaciones` para que admin global con cuenta activa, correo confirmado y MFA AAL2 configure entre 1 y 10 fotos por publicación.
- La configuración queda en schema privado con RLS/grants mínimos, historial append-only, requests UUID idempotentes y no-op sin nueva versión. El servidor y PostgreSQL aplican el límite a cada carga; reducirlo conserva las fotos existentes y bloquea nuevas cargas hasta quedar bajo el valor vigente.
- Local: dos migraciones forward-only aplicadas sin reset; pgTAP 21 archivos/985 aserciones, Vitest 27 archivos/122 pruebas, lint, typecheck, build Next de 36 rutas incluido en E2E, y E2E 9 PASS/1 SKIP intencional. `db lint` exit 0 con tres avisos `extra` previos de otras funciones.
- Supabase Production recibió las dos migraciones faltantes y quedó con 47 versiones. El push fast-forward del checkpoint a `main` se verificó; Vercel desplegó ese SHA en estado `READY`.

## 2026-11-30 — Fase 13, identidad pública configurable

- Se añadió `/admin/configuracion/general` para editar el nombre público, eslogan y correo oficial opcional. El pie del sitio, la marca visible y metadata de las páginas públicas leen la configuración guardada; sin dirección de contacto, no se muestra un enlace ficticio.
- PostgreSQL mantiene la fila de configuración y las solicitudes en schema `private`; un RPC público devuelve únicamente esos tres valores y las mutaciones requieren admin global activo, correo confirmado y AAL2. Requests UUID son idempotentes, no-ops no crean versión y los cambios tienen snapshots append-only.
- La primera regresión E2E detectó que la RPC administrativa incluía el UUID interno del actor innecesariamente. Se corrigió con una migración forward-only que minimiza el DTO; pgTAP verifica su ausencia.
- Local: pgTAP 20 archivos/931 checks, Vitest 26 archivos/115 pruebas, lint/typecheck, build de 35 rutas, `db lint` sin errores y E2E local 1/1 PASS. `db lint` conserva cuatro avisos previos `extra` de variables defensivas en funciones de imágenes/reembolso.
- Las migraciones locales `20261130035622` y `20261130040218` se aplicaron por MCP al ref confirmado `fqrzfulabbjvcdusrvhu`, como `20261130041314` y `20261130041315`. Local y Production tienen 45/45 nombres de migración coincidentes. Lectura remota verificó RLS, grants y valores iniciales; no hubo escrituras de negocio.
- Se verificó localhost con 13 categorías y cero perfiles, publicaciones, transacciones, pagos o comisiones; Production presenta los mismos conteos. No había filas de negocio para copiar.
- Sin cambios a Auth, Storage, Vercel o GitHub; sin push, PR, deployment ni pagos reales.

## 2026-11-30 — Fase 13, configuración del catálogo

- Se añadió `/admin/configuracion` para crear y actualizar categorías, ordenarlas y activarlas/desactivarlas. La interfaz no ofrece borrado; PostgreSQL bloquea la desactivación si la categoría contiene publicaciones activas, en revisión o reservadas.
- Las RPC requieren administrador global activo, correo confirmado y MFA AAL2 en la base; el cliente no tiene escritura directa. Cambios y snapshots anterior/nuevo se guardan en tablas privadas append-only; UUID de solicitud garantiza idempotencia y los no-op no actualizan `updated_at` ni generan auditoría.
- Tres migraciones forward-only pasan localmente. Las mutaciones se separan en RPC tipadas `admin_create_category` y `admin_update_category`; las pruebas cubren grants, AAL2, staff delegado, slug, idempotencia, no-op y bloqueo por publicaciones existentes.
- La suite local pasó 19 archivos/888 aserciones pgTAP, 25 archivos/112 pruebas Vitest, lint, typecheck y build de 34 rutas. El E2E local comprobó el acceso al módulo de categorías con admin sintético (1/1).
- Las tres migraciones se aplicaron por MCP a Paradise Production `fqrzfulabbjvcdusrvhu` como `20261130034745`, `20261130034750` y `20261130034754`. La lectura posterior confirma 43 migraciones, 37/37 tablas públicas con RLS, los grants esperados, 13 categorías y cero usuarios Auth, perfiles, publicaciones o transacciones. No se ejecutaron RPC de negocio en Production.
- No se tocaron Auth, Storage, Vercel o GitHub; sin push, PR ni deployment.

## 2026-11-30 — Fase 13, finanzas administrativas

- Se añadió `/admin/finanzas` para administradores globales con MFA AAL2. El reporte filtra hasta 366 días por estado, canal, categoría y usuario/artículo; separa el volumen interno de los cierres externos y distingue comisión snapshot, pagos simulados y asientos netos del ledger.
- La configuración de comisión permite 0–100% con precisión de puntos base. Cada cambio entra en vigor con el reloj de PostgreSQL, crea una versión inmutable y deja auditoría; una clave UUID vuelve idempotentes tanto la solicitud original como su repetición. Las tasas fijadas en transacciones existentes no cambian.
- La exportación CSV requiere los mismos filtros y autorización, admite hasta 5,000 filas, no contiene correos y neutraliza celdas que podrían ejecutarse como fórmulas. Montos se exportan desde unidades menores enteras; no se recolecta ni representa dinero real.
- Las migraciones locales `20261130024448_admin_finance_reporting_commission_management.sql` y `20261130031037_finance_completed_breakdowns.sql` pasan localmente. MCP las aplicó al mismo proyecto `fqrzfulabbjvcdusrvhu` como `20261130031925` y `20261130031926`; la lectura posterior confirmó 40 migraciones, 37/37 tablas públicas con RLS y cero cuentas/transacciones/pagos/ledger en Production.
- Validación local: pgTAP 18 archivos/855 checks, Vitest 24 archivos/109 pruebas, lint, typecheck, build de 33 rutas y E2E local de acceso al panel/descarga CSV PASS 1/1. `db lint --schema public --fail-on error` pasó con cuatro avisos `extra` anteriores. El advisor remoto conserva hallazgos preexistentes de tres vistas de reputación `SECURITY DEFINER`, funciones privilegiadas intencionales y tablas sin grants directos; no se ejecutaron operaciones de negocio remotas.
- No se tocó Auth, Storage, Vercel o GitHub; no hubo push ni deployment.

## 2026-11-30 — Fase 13, permisos administrativos granulares

- Se añadió `/admin/permisos` para que un administrador global active o revoque únicamente los alcances `accounts`, `verification` y `moderation`. La operación exige AAL2, cuenta activa, correo confirmado, actor distinto del objetivo y motivo de una lista controlada; cada cambio queda en la bitácora append-only.
- El acceso de Server Components, acciones, RPC, RLS y Storage se deriva de `get_my_admin_access` y de los helpers SQL; los permisos de cliente/metadata Auth no son fuente de autorización. El personal delegado no recibe acceso al dashboard ni a la gestión de permisos. El directorio identifica integrantes del equipo y bloquea cambios de estado sobre sus cuentas.
- Las migraciones `20261130020126_granular_admin_permissions.sql` y `20261130022106_include_delegated_staff_in_account_directory.sql` se aplicaron incrementalmente en local y Paradise Production (`fqrzfulabbjvcdusrvhu`). `migration list` confirmó la misma secuencia de 38 versiones. No se crearon usuarios ni datos de negocio en remoto.
- Validación local: pgTAP 17 archivos/794 checks, Vitest 22 archivos/103 pruebas, lint, typecheck y build de 31 rutas PASS; E2E local PASS 1, SKIP 1 intencional para CAPTCHA Always-fail. `db lint` no reportó errores y mantiene cuatro avisos `extra` preexistentes.
- Finanzas administrativas detalladas, configuración versionada y exportación CSV siguen pendientes. Sin push de GitHub, cambios de Auth/Storage, deployment de Vercel ni pruebas con usuarios remotos.

## 2026-11-29 — Reconstrucción remota desde localhost

- Por solicitud expresa del propietario, se reconstruyó el esquema de Paradise Production (`fqrzfulabbjvcdusrvhu`) a partir de las migraciones locales. El reset inicial se detuvo en la segunda migración porque los buckets de Storage sobreviven al reset; se conservaron y se completó `storage_foundation` con upsert idempotente. Después se aplicaron las 34 migraciones pendientes por `db push`.
- La verificación final confirmó 36/36 versiones de migración alineadas, 37 tablas públicas con RLS, 13 categorías y una regla de comisión; no hay usuarios Auth, perfiles ni datos comerciales. No se copiaron eventos sintéticos E2E ni fixtures.
- El asesor de salud no reportó findings. Security y Performance repiten avisos ya documentados, incluidos RPC privilegiados guardados, índices sin uso por volumen cero y FKs por indexar; no apareció un bloqueo de salud.
- Se conservaron los cuatro buckets de Storage y 18 objetos privados legacy de `property-images`. No hubo cambios a Auth config, Vercel, GitHub, push o deployment. Exportes locales de recuperación están en `.paradise-recovery/2026-11-30-supabase-resync/`; el dump remoto de esquema falló por autenticación, pero la secuencia local de migraciones reconstruye el esquema.

## 2026-11-29 — Fase 13, cuentas administrativas y bitácora

- Se agregó `/admin/usuarios`, con búsqueda literal por nombre público/usuario, filtros por estado, verificación y correo confirmado (solo indicador; nunca dirección de correo). No muestra documentos INE ni metadatos privados.
- Se agregó `/admin/auditoria`; el registro append-only conserva actor y cuenta objetivo mediante UUID pseudónimo, código de acción/motivo, transición de estado y fecha. No admite texto libre, actualizaciones ni borrados desde API.
- El cambio de estado exige admin activo, correo confirmado y AAL2 también en Postgres. Bloquea auto-cambio, cuentas administrativas, motivos no catalogados y cierre definitivo; la reactivación requiere solicitud/apelación/revisión aprobada. Una repetición idempotente no duplica eventos.
- Nueva migración `20261130010911_admin_audit_account_controls.sql`; en Production el MCP la registró como `20261130012822`. Solo se sincronizó esquema; la comprobación read-only confirmó cero perfiles y cero eventos remotos.
- Validación local: pgTAP 16 archivos/743 checks; Vitest 21 archivos/99 pruebas; lint, typecheck, db lint y build de 30 rutas PASS. E2E local `e2e/auth.spec.ts` PASS 1/1 e incluye suspensión/reactivación y revisión de bitácora en móvil.
- El test elimina cuentas/listings E2E antes y después, pero conserva 3 eventos sintéticos locales debido a la política append-only. Sin Auth/Storage/Vercel/GitHub remotos, push o deployment.

## 2026-11-29 — Fase 13, dashboard agregado administrativo

- Se implementó `/admin` con métricas reales de usuarios, verificaciones, publicaciones, transacciones, reportes y categorías, más series de ventas para 7/30/90 días.
- El acceso financiero usa una RPC agregada `SECURITY DEFINER`, restringida en PostgreSQL a admin activo con correo confirmado y MFA AAL2. No da acceso global a tablas financieras ni perfiles.
- Importe y conteos se serializan como cadenas enteras; el resumen no expone correos o UUIDs. Se etiqueta como simulación y separa cierres externos de ventas internas. Conversión se indica como no disponible.
- pgTAP: 15 archivos/688 checks; Vitest: 20 archivos/94 pruebas; lint, typecheck, build de 28 rutas y E2E local focal 1/1 pasan. E2E verificó el selector de periodo y viewport móvil; se corrigió el overflow del menú admin.
- Migración `20261130003543_admin_dashboard_summary.sql` aplicada incrementalmente en local y al ref Paradise Production `fqrzfulabbjvcdusrvhu`; el MCP registró versión remota `20261130005852`. No se escribieron datos de negocio.
- Auth, Storage, Vercel y GitHub no cambiaron; sin push ni deployment.

## 2026-11-29 — Fase 12, opiniones verificadas y reputación

- Añadidas tablas de reseñas, reportes y auditoría de moderación mediante migraciones locales forward-only y sincronizadas con Paradise Production. Solo participantes de una compra interna completada pueden opinar una vez dentro de 14 días; la calificación y el comentario son inmutables.
- Implementada publicación de doble ciego: las opiniones se revelan juntas cuando ambas partes envían o cuando termina el plazo. El perfil público expone estadísticas por rol sin identificadores de transacción.
- Añadidos respuesta única de la persona reseñada, reportes con límite temporal y moderación admin+AAL2 con exclusión de conflictos y eventos append-only. Una cuarta migración agrega conteos públicos de compras/ventas internas completadas, sin IDs.
- Añadido historial privado de compras y ventas en `/cuenta/operaciones`, filtrado por RLS y con enlaces a conversaciones para revisar/completar acciones.
- Integrados Server Actions Zod, DAL `server-only`, pantalla de opiniones en conversaciones, perfiles públicos y cola `/admin/resenas`.
- Validación local observada: pgTAP 14 archivos/642 aserciones; Vitest 19 archivos/82 pruebas; lint/typecheck y build PASS. Después del historial privado, `pnpm test:e2e:local` pasó 9/1 SKIP intencional y el E2E focal posterior de pagos pasó 1/1. La suite completa emitió una vez un log no fatal `The destination stream closed early` tras el test de ofertas; no se reprodujo en el test focal de pagos. Los fixtures locales quedaron en cero.
- MCP verificó en Production las cuatro migraciones F12 con versiones `20261130001443`, `20261130001444`, `20261130001445` y `20261130001510`; hay 37 tablas públicas, todas con RLS. Las 13 categorías ya coincidían y no había datos de negocio locales que transferir. No se añadieron fixtures ni cuentas; Storage, Auth, Vercel y GitHub no cambiaron, y no hubo push/deploy.

## 2026-11-29 — Fase 11, flujo de pagos académicos

- Añadido esquema SQL versionado para reglas/snapshots de comisión, intentos simulados, eventos idempotentes, reembolsos y ledger append-only balanceado. Tasa inicial 10%; todos los importes usan centavos enteros.
- Añadidos RPC de servidor para procesar escenarios simulados/reembolsos y RPC autenticadas para vendedor-entrega y comprador-finalización. Se ampliaron constraints de estados mediante migración correctiva forward-only y se mantuvo monotonicidad de timestamps.
- Añadidos proveedor académico server-only, Server Actions Zod que derivan actor de `auth.getUser()`, resumen financiero en el panel de conversación y UI explícita de resultados simulados.
- Añadidos E2E locales de ofertas y del ciclo pendiente→éxito, entrega, completado y reembolso previo a entrega; fixtures sintéticos se limpian en localhost. Se corrigió la limpieza de comisiones append-only usada por la prueba de ofertas.
- Validación local: pgTAP 13 archivos/581 checks; Vitest 18 archivos/78 pruebas; lint/typecheck y build Next.js 16.3.0/25 rutas PASS; regresión E2E completa 9 PASS/1 SKIP intencional. Los recuentos de fixtures locales quedaron en cero.
- Tres migraciones aplicadas incrementalmente al proyecto Paradise Production (`fqrzfulabbjvcdusrvhu`); MCP verificó 34 tablas con RLS, tasa 10%, cero usuarios/operaciones financieras y grants esperados. No se tocaron Auth, Storage, GitHub o Vercel; no hubo pagos, fixtures remotos, push ni deploy.

## 2026-11-29 — Inicio de Fase 11 (auditoría y contrato)

- Confirmado en PostgreSQL local que aún no existen tablas financieras y que una transacción solo puede quedar `pending_payment`, `cancelled` o `externally_closed`.
- Iniciado el diseño de proveedor de simulación server-only, montos en centavos, tasa inicial 10% versionada, snapshot comercial por transacción, eventos idempotentes y ledger simulado append-only con asientos compensatorios.
- No se creó migración ni se escribieron filas; todavía no hay flujo de pago, devolución ni comisión.

## 2026-11-29 — Fase 10, ofertas, reservas y transacciones

- Implementadas tablas de ofertas, historiales y transacciones con RLS, grants mínimos, idempotencia, snapshot comercial y restricciones de estado.
- Añadidas RPC autenticadas para oferta/contraoferta, aceptación y reserva atómica, cancelación previa al pago y cierre externo sin buyer, pago o comisión.
- Al reservar o cerrar una publicación, un trigger concluye en la misma transacción las otras ofertas pendientes con historial `listing_unavailable` y actor nulo. Corregida la normalización de razones de rechazo y retirada.
- DAL, validación Zod, Server Actions y UI integran oferta/contraoferta, aceptación y reserva, cancelación anterior al pago y cierre externo; E2E local cubre dos participantes y concurrencia de aceptación.
- Cinco migraciones incrementales aplicadas a Supabase local y al proyecto Paradise Production `fqrzfulabbjvcdusrvhu`, sin reset ni carga de datos de prueba. pgTAP pasó 12 archivos/497 checks; `migration list` y MCP confirmaron 27 versiones iguales.
- Local y remoto tienen 27 tablas públicas con RLS y 13 categorías. Los recuentos revisados de perfiles, publicaciones, mensajes, ofertas, transacciones y notificaciones son cero en ambos; Auth remoto tiene cero usuarios. La copia de base aplicada fue el esquema versionado y los datos del seed (categorías), no cuentas/datos locales de prueba.
- Se agregaron cuatro índices parciales de FK de ofertas/transacciones. Advisor remoto dejó de reportar esas FKs nuevas; quedan 14 FKs anteriores sin índice. Tres advertencias `SECURITY DEFINER` corresponden a RPC autenticadas con `search_path` vacío y grants revisados.
- Validaciones locales completas de Fase 10: `pnpm lint`, `pnpm typecheck`, `pnpm test` (17 archivos/70 pruebas), build Next.js 16.3.0/25 rutas, Playwright 8 PASS/1 SKIP y pgTAP 12/497. `db lint public --fail-on error` terminó sin errores y mantiene tres advertencias `extra` preexistentes.
- Una consulta posterior de CLI `db push --dry-run` falló al autenticar `cli_login_postgres`; no se hizo otra escritura. El historial de migraciones MCP/CLI y la consulta de índices comprobaron la aplicación remota.
- No se tocaron los objetos legacy de Storage, GitHub ni Vercel; no hubo push ni deploy. El mensaje de éxito de oferta se ajustó para no afirmar una notificación inexistente. Los avisos automáticos de ofertas siguen pendientes.

## 2026-11-29 — Reemplazo del esquema Supabase anterior

- Por instrucción expresa del propietario, se ejecutó `pnpm dlx supabase@3.4.0 db reset --remote=fqrzfulabbjvcdusrvhu --yes` sobre el proyecto Paradise Production. Se aplicaron desde cero las 22 migraciones circulares hasta `20261129191502` y el seed configurado.
- Verificación MCP posterior: 23 tablas públicas, todas con RLS; cero tablas inmobiliarias; 13 categorías; 0 usuarios Auth (antes 7). No se copiaron filas de pruebas locales.
- Supabase Storage conserva cuatro buckets y 18 objetos en el bucket privado antiguo `property-images`; no se modificó su contenido. El proyecto Vercel y GitHub no se modificaron ni desplegaron.
- No había backup físico ni PITR habilitado. Se guardaron localmente exports de esquema y estado público en `.paradise-recovery/2026-11-29-supabase-cutover/`; el export remoto contiene solo esquema, no datos.
- Asesores remotos: sin hallazgos de health; avisos de permisos de funciones y rendimiento quedan registrados en `docs/SECURITY.md` y `PROGRESO.txt` para revisión antes de tráfico real.

## 2026-11-29 — Confirmación de contraseña en el registro

- El formulario `/registro` ahora solicita «Confirma tu contraseña» y el esquema Zod del servidor rechaza confirmaciones vacías o distintas antes de llamar a Supabase Auth. El valor de confirmación no se manda al proveedor ni se persiste.
- Se cubrieron igualdad y discrepancia con pruebas unitarias y se actualizaron todos los registros ficticios de Playwright para completar el campo.
- Validación local: `pnpm test` (16 archivos/62 pruebas), `pnpm lint`, `pnpm typecheck`, build Next.js 16.3.0 y E2E del flujo de registro/confirmación/perfil (1 PASS). La suite E2E emitió avisos preexistentes de `getSession`; no se cambió el manejo de sesiones en este bloque.
- No requiere migración ni altera Supabase remoto, GitHub o Vercel.

## 2026-11-29 — Fase 09 iniciada

- Se inició la auditoría de mensajería y Realtime tras verificar localmente la búsqueda por radio de Fase 08.
- Confirmado que la app activa aún no contiene conversaciones ni mensajes, y que Realtime está habilitado en la configuración local. Ninguna migración, integración o conexión remota fue modificada en este bloque.
- El contrato de datos y acceso quedó definido: mensajes canónicos en PostgreSQL, canales privados y RLS, mutaciones por RPC, idempotencia, rate limit, bloqueo y reportes minimizados.
- La primera migración de esquema se aplicó localmente. pgTAP detectó una ambigüedad PL/pgSQL en el RPC de inicio; se conservará la migración aplicada y se corregirá mediante una migración nueva.
- Se añadió la migración correctiva `20261129182702_circular_messaging_rpc_fix.sql`; la segunda corrida ya ejecuta el RPC, pero la suite F09 detectó un estado de fixture con filas duplicadas y un caso de self-contact mal autenticado. La suite completa sigue pendiente.
- En el checkpoint de la capa de datos F09, PostgreSQL 17.12 local pasó tres migraciones y pgTAP 11 archivos/398 checks, con `list_my_conversations` SECURITY INVOKER, preview truncado, no leídos y límite 1–100. En ese momento interfaz y E2E estaban pendientes; los bullets siguientes registran su implementación y validación.
- Se añadieron DAL server-only, Server Actions validadas, inbox `/cuenta/mensajes`, detalle con historial paginado y controles de enviar/leído/archivo/bloqueo/reporte. La ficha activa inicia o abre la conversación existente; se revalida elegibilidad en servidor/DB.
- Realtime usa el canal privado `conversation:<uuid>` y Postgres Changes con SELECT directo protegido por RLS; un E2E local con dos sesiones observó entrega en ambas direcciones y el tercero recibió 404. En ese checkpoint pasaron `pnpm lint`, `pnpm typecheck`, Vitest 15 archivos/59 pruebas, pgTAP 11/398 y el build. Los avisos y regresión posterior se completaron en los bullets siguientes. Sin cambios remotos.
- La regresión E2E completa previa a notificaciones pasó 7 casos con 1 omisión intencional. Se añadió `notifications` por mensaje, RLS de dueño, RPC de bandeja/marcado leído y topic privado por usuario; el cuerpo del mensaje no se copia.
- La página `/cuenta/notificaciones`, el contador de no leídos y la actualización Realtime quedaron implementados. pgTAP pasó 11 archivos/423 checks, Vitest pasó 16 archivos/61 pruebas, lint/typecheck pasaron y el E2E focal pasó 1/1 con aviso nuevo en vivo, marcado leído y tercero denegado. La suite completa posterior pasó 7 E2E y omitió 1 escenario CAPTCHA intencional; build de 25 rutas. Fase 09 verificada localmente. Sin cambios remotos.

Los cambios del marketplace se registran por fase. El historial de la plataforma anterior se preserva en archive/real-estate/CHANGELOG.md y en la rama de respaldo.

## [Unreleased] — 2026-11-29

### Fase 08 — Búsqueda geográfica optativa (verificada localmente)
- Añadida la zona aproximada opcional del vendedor para publicaciones activas. PostGIS usa `private.listing_approximate_locations`, RLS, grants cerrados, RPCs por dueño y GiST; la zona se elimina al pausar, rechazar, vender, archivar o borrar la publicación.
- El visitante activa la geolocalización con una acción y permiso del navegador. Las coordenadas se redondean antes de enviarse, solo viven en memoria de la página, no se guardan ni aparecen en URL/analytics. La RPC valida filtros/radios y devuelve IDs, distancia entera aproximada y conteo; el DTO no incluye coordenadas.
- Añadida búsqueda por radio de 1/5/10/25/50 km y combinación con búsqueda/filtros del catálogo. El encabezado conserva el radio realmente aplicado hasta que la persona actualiza resultados.
- Migración `20261129081810_listing_approximate_geolocation.sql` y tipos TypeScript generados desde Supabase local; aplicada solo en localhost, sin reset, proyecto remoto ni dependencia nueva.
- Validación final: pgTAP 10 archivos/324 aserciones; Vitest 14 archivos/56 pruebas; lint/typecheck/build (Next 16.3.0, 30 rutas) PASS; Playwright local 6 PASS/1 SKIP intencional. `db lint public` sin errores y conserva 3 advertencias `extra` previas de RPCs de imágenes.
- No hubo operación MCP, push, PR, cambio remoto o deployment. La retención de identificadores y el costo/abuso de búsqueda pública requieren revisión antes de un despliegue abierto.

### Fase 08 — Favoritos privados (verificados localmente)
- Añadida `favorites` con PK compuesta, timestamp por defecto del servidor, índices, RLS por propietario y grants mínimos; solo inserta `listing_id`, solo para publicación activa ajena y sin UPDATE.
- Añadidas acciones servidor para guardar/quitar, controles en tarjetas y fichas, y `/cuenta/favoritos` privada con paginación de 24, lote de lecturas de catálogo y fila genérica removible para publicaciones ya no activas. No se copia título ni precio a favoritos.
- Añadida cobertura pgTAP de aislamiento y reglas de acceso, prueba de rutas de retorno y E2E autenticado guardar/listar/quitar.
- Migración `20261129071847_marketplace_favorites.sql` aplicada únicamente al Supabase local. Validación: pgTAP 8 archivos/296 aserciones; Vitest 12 archivos/44 pruebas; lint, typecheck, build y E2E local 6 PASS/1 SKIP. `db lint public` sin errores y con tres advertencias `extra` previas de RPCs de imágenes.
- Radio geográfico sigue pendiente de consentimiento y política de precisión/retención. Sin operación MCP, cambio remoto, push o despliegue.

### Fase 08 — Filtro por fecha de publicación (verificado localmente)
- Añadidos filtros inclusivos `from`/`to` para la fecha de publicación; la consulta convierte el día calendario `America/Mexico_City` a límites UTC semiabiertos. La zona horaria de presentación se centraliza en `src/config/locale.ts`.
- Añadido el índice parcial `listings_active_created_at_idx` para el feed global activo y los rangos por `created_at`; sin backfill ni modificación de filas existentes.
- Migración `20261129074806_marketplace_publication_date_filter.sql` aplicada solo a Supabase local. Validación: pgTAP 9 archivos/300 aserciones, Vitest 13 archivos/49 pruebas, lint/typecheck, build y E2E local 6 PASS/1 SKIP. La prueba autentificada confirma el día local completo y una fecha futura vacía.
- No hubo operación MCP, migración remota, push o despliegue. Búsqueda por radio continúa pendiente de política de privacidad.

### Fase 08 — Catálogo y búsqueda (primer bloque verificado localmente)
- Añadida búsqueda PostgreSQL de texto completo en español con columna generada ponderada e índice GIN parcial para artículos activos.
- Añadida la vista `marketplace_listings` con `security_invoker`, mínimo de datos públicos y señal booleana de verificación; RLS y Storage mantienen su alcance.
- Añadidas ruta de catálogo `/publicaciones`, búsqueda, filtros de categoría/precio/condición/circularidad/verificación/municipio/estado, orden, paginación y ficha pública con fotografías firmadas por cinco minutos.
- La portada y navegación llevan al catálogo real; una búsqueda sin resultados permanece vacía, sin artículos falsos. El enlace de denuncia se integra en la ficha; mensajería y compra siguen pendientes.
- Migración `20261129064425_public_catalog_search.sql` aplicada incrementalmente solo a Supabase local. `supabase test db`: 7 archivos/270 aserciones; `pnpm test`: 11 archivos/42 pruebas; lint/typecheck/build pasan; E2E 6 PASS/1 SKIP. `db lint public` sin errores y con tres advertencias `extra` previas en RPCs de imágenes.
- Favoritos, radio geográfico y revisión accesible/performance completa siguen pendientes. No hubo cambios MCP/remotos, push ni deploy.

### Fase 07 — Publicaciones (verificada en local)
- Añadidas las tablas `listings`, `listing_images`, `listing_price_history`, `listing_status_history` y controles privados del estado de cuenta; RLS limita lectura, edición y transición por usuario, estado y admin+AAL2.
- El bucket `listing-images` sigue privado. El cliente no puede subir objetos ni modificar metadata directamente; el Route Handler valida propiedad/estado, decodifica JPEG/PNG/WebP y los reescribe como WebP sin metadata.
- Implementados formularios y Server Actions de cuenta para crear/editar borradores, enviar a revisión, pausar y archivar. Publicar requiere correo confirmado, verificación aprobada y cuenta activa; aprobación propia está prohibida.
- Implementados carga, vista previa temporal, reordenamiento y borrado compensatorio de hasta diez fotos, además de la cola `/admin/publicaciones` con MFA AAL2 y motivo de rechazo.
- Añadidas denuncias privadas de publicaciones activas: una abierta por persona/publicación, RLS para reportante y moderación AAL2, eventos append-only, formulario `/publicaciones/{listingId}/denunciar`, vista personal `/cuenta/reportes` y cola `/admin/reportes`. Se impide reportar la propia publicación y revisar casos con conflicto del administrador.
- Añadida la Política de publicaciones v1 y su página pública. Enviar un borrador exige una casilla explícita; la aceptación versionada se registra por una RPC solo de servidor y el trigger de PostgreSQL impide omitirla. Usuarios autenticados no pueden insertar ni alterar el registro.
- Añadida la acción segura «Duplicar como borrador», con comprobación de propietario/categoría activa. Copia los campos del artículo y deja las fotos para volverlas a cargar; el editor añade vista previa privada e historial de precios.
- Ocho migraciones de Fase 07 están aplicadas incrementalmente solo en Supabase local; 14 migraciones activas del marketplace en total. Sin reset ni operación remota.
- Fase 07 verificada localmente: `supabase test db` 6 archivos/245 aserciones; Vitest 10 archivos/38 pruebas; lint/typecheck PASS; build PASS con 27 rutas; E2E 5 PASS/1 SKIP intencional. E2E recorre copia, vista previa, historial de precio, política, fotos, moderación y denuncias. `db lint` sin errores y con tres advertencias `extra` previas por variables de bloqueo `FOR UPDATE`.
- La revisión legal de la política, apelaciones, retención/eliminación de reportes, acceso a un Supabase circular aislado y validación remota siguen pendientes. Ningún cambio remoto, push ni despliegue.

### Fase 06 — Verificación local completada
- Añadidas solicitudes de verificación demo, metadata privada, decisiones append-only, auditoría minimizada de acceso, RPCs restringidos y purga con plazos técnicos; migraciones `20261129011735`, `20261129014122` y `20261129015503` aplicadas solo a Supabase local sin reset.
- El bucket `identity-documents` ya no permite carga/lectura directa a clientes. El único archivo admitido en el modo local es una muestra ficticia sin PII por checksum exacto, reescrita en servidor con Sharp.
- Añadidos upload autenticado, cuenta de verificación, guardia de administración con rol+AAL2, cola de revisión, entrega de imagen no cacheable auditada y ruta de retención protegida por `CRON_SECRET`.
- Corregida la ruta UUID del proxy de revisión: los archivos están bajo la carpeta del solicitante, no la del administrador. Un test HTTP demuestra que el admin+AAL2 recibe JPEG `no-store`, se audita lectura y revisión, y no se envían bytes si falla el RPC de cierre de auditoría.
- E2E autenticado validó la cola, revisión, borrado inmediato en Storage y purga Cron local (401 sin secreto; 200 con secreto aleatorio temporal, elimina el objeto vencido). El rol administrativo temporal se elimina al finalizar.
- Validación local final: lint/typecheck, 23 pruebas unitarias, build, `db lint public`, 104 aserciones pgTAP, E2E completo 4 PASS/1 SKIP intencional y CAPTCHA Always fail 1/1 PASS.
- Fase 06 está verificada solo localmente. No se tocó Supabase remoto, Vercel, GitHub ni producción; no se usaron documentos reales. Configuración remota, Vercel Cron y revisión legal siguen pendientes.

### Fase 05 — Autenticación local
- Implementados registro, confirmación, login/logout, recuperación y cambio de contraseña, perfil público/privado y callback PKCE; sesión actualizada por Next Proxy.
- Supabase Auth usa CAPTCHA Turnstile nativo y límites de Auth locales; cada token se envía una sola vez.
- Migración Auth crea perfil, rol base y consentimientos versionados en DB, ignorando el rol en metadata del cliente. El perfil público omite correo; términos y privacidad se identifican como borradores académicos.
- Validación local con Mailpit y claves dummy: 15 unitarias, 65 aserciones pgTAP, 4 E2E PASS y CAPTCHA inválido 1/1 PASS; lint, typecheck, build de 13 rutas y `db lint public` pasan. No se verificó proyecto remoto ni SMTP real.
- Helper de CAPTCHA inválido reinicia Auth sin borrar la base; comprueba loopback y oculta las claves CLI. No se agregó dependencia ni se modificó lockfile; no hubo cambios remotos, push ni despliegue.

### Fase 06 — Auditoría inicial
- Revisadas en local las policies del bucket privado de identidad y las tablas/roles actuales: propietario con SELECT/INSERT por carpeta, límite 5 MiB y MIME JPEG/PNG; no hay solicitudes, decisiones, historial ni auditoría admin, ni validación del contenido binario. Sin consultas remotas.
- Auditoría y diseño original están en docs/DATABASE.md, docs/PRIVACY.md y docs/SECURITY.md. Se cambió la entrega desde URL firmada a proxy autenticado con `no-store`, porque un token expirado no basta para asegurar retirada inmediata desde caché/CDN.

### Reconstrucción
- Se creó una rama local independiente y se verificó la recuperación del árbol previo.
- Se documentó un plan de 20 fases y se archivaron documentos, migraciones y recursos visuales fuera de las rutas activas.
- Se retiraron las rutas, módulos, endpoints, metadatos, estilos y recursos visuales anteriores del árbol activo. El proyecto conserva solo infraestructura compartida que se revisará por fase.
- Se añadió el shell de Paradise Circular, identidad inicial, tokens, documentación del producto y pruebas E2E de la portada. Se actualizó el nombre del paquete y se retiró Nodemailer, usado únicamente por el correo anterior.
- Validación Fase 02: lint, typecheck, 3 unitarias, build de dos rutas y 2 E2E pasan; axe no encontró violaciones seleccionadas en portada. Las rutas retiradas responden 404. No hay esquema nuevo ni funciones comerciales disponibles.
- Fase 02 quedó registrada en el commit local `d4df80b`; el bundle recuperable actualizado se verificó con las ramas main, backup y rebuild. No hubo push ni cambios remotos.
- Inicio de Fase 03: inventario del scaffold visual retenido; no se añadieron rutas de comercio ni se realizaron cambios remotos.
- Fase 03 verificada: layouts base por route group, tokens semánticos, selector claro/oscuro/sistema, navegación y portada informativas, estados de error. Lint/typecheck, 5 unitarias, build y 3 E2E pasan; axe no reportó violaciones WCAG seleccionadas en ambos temas. No hay catálogo ni operaciones activas.
- Implementación de Fase 03 guardada en el commit local `e066df1`; no se ha subido a GitHub.
- Bundle de recuperación con el shell de Fase 03 verificado: `/tmp/paradise-circular-phase03-2026-11-28.bundle`.
- Inicio de Fase 04: preparación del modelo PostgreSQL circular en local. El ref Supabase anterior permanece intacto; no se aplicarán migraciones hasta que exista un proyecto aislado.
- El ER inicial y las reglas de tipos, índices, RLS, pagos y Storage quedaron documentados; todavía no existen migraciones activas ni SQL validado.
- El id local de Supabase se renombró a `paradise-circular`; no se vinculó ni modificó el proyecto remoto.
- Diseño de Fase 04 guardado localmente en `3d3a9d3`; la migración y sus pruebas quedan pendientes de un entorno PostgreSQL aislado.
- Bundle recuperable con el diseño Fase 04 incluido: `/tmp/paradise-circular-phase04-design-2026-11-28.bundle`.
- En curso: borrador local de migración fundacional por CLI; sin aplicar a ningún servicio.
- Migración fundacional escrita con perfiles públicos, asignaciones de rol no editables por cliente, preferencias privadas, consentimientos append-only y 13 categorías iniciales; RLS y grants mínimos expresados en el SQL. Pendientes pruebas PostgreSQL/RLS y revisión de Storage. Sin cambios remotos.
- Bundle de recuperación actualizado y verificado después del borrador SQL: `/tmp/paradise-circular-phase04-foundation-2026-11-28.bundle` (historial completo y ramas main, backup y rebuild).
- Se preparó una suite pgTAP de 28 aserciones para RLS, aislamiento, grants, timestamps, categorías y restricciones; pendiente de ejecución en una pila local Supabase.
- Se agregó `supabase/seed.sql` sin datos demostrativos; las categorías iniciales pertenecen a la migración fundacional.
- Se añadió `.github/workflows/database.yml` para probar la reconstrucción local Supabase y pgTAP en CI, sin credenciales remotas; ejecución pendiente de push/PR autorizado.
- Commit CI local: `46a7c35`. Bundle de recuperación verificado con migración, pruebas y workflow: `/tmp/paradise-circular-phase04-ci-2026-11-28.bundle` (SHA-256 `e3d968887ac766c846caefd3ad8f40963b73d71aaa0d4cd6c6efafbd4d59e296`).
- Podman rootless quedó instalado localmente con autorización. La pila Supabase inició con `logflare,vector` excluidos porque esos servicios requieren un socket Docker que este entorno no expone; Postgres y los servicios restantes quedaron saludables.
- `supabase db reset` reconstruyó la base desde cero con `linked_project:null` y aplicó la migración fundacional y el seed vacío. La primera ejecución de pgTAP detectó dos CTE de modificación inválidos dentro de expresiones escalares; la suite se corrigió para verificar el estado tras UPDATE bajo RLS.
- Validación local Fase 04: `supabase db reset` terminó con exit 0 y `supabase test db` pasó 1 archivo/28 aserciones. No se usó Supabase remoto. Los buckets, tipos generados y la ejecución del workflow en GitHub siguen pendientes.
- Se añadió una migración de Storage con buckets `avatars` público, `listing-images` privado y `identity-documents` privado; límites por bucket, MIME permitidos y policies por carpeta/UID. La revisión administrativa de identidad no tiene acceso SQL directo: se añadirá con un endpoint de servidor auditado en Fase 06.
- Segunda validación local desde base limpia: ambas migraciones se aplicaron; pgTAP pasó 2 archivos/49 aserciones, incluida lectura y escritura de metadata de objetos propios y denegación de objetos ajenos. No se subieron binarios ni se probó el servicio HTTP de Storage; no hubo cambios remotos.
- Se generó `src/types/database.types.ts` desde Postgres local con Supabase CLI 3.4.0. `pnpm lint` y `pnpm typecheck` pasaron después de generarlo.
- Prueba HTTP local real de Storage con dos cuentas sintéticas y PNG de 1 píxel: carga/lectura pública de avatar, carga de publicaciones y documentos privados, descarga y URL firmada por propietario, denegación de acceso/carga cruzada; los objetos y cuentas de prueba se eliminaron. No se usaron documentos personales ni se contactó Supabase remoto.
- `supabase db lint --schema public --fail-on error` no encontró errores. El análisis del esquema `storage` señaló funciones internas de Supabase (`storage.list_objects_with_delimiter`, `storage.search`, `storage.search_by_timestamp`) que usan SQL dinámico; esas funciones no pertenecen a las migraciones del producto y no se modificaron.
- El workflow local de base agrega lint del esquema `public` y comparación del archivo de tipos generado. PyYAML validó el YAML y la regeneración local comparada con `src/types/database.types.ts` no mostró diferencias; GitHub Actions aún no se ejecutó.
