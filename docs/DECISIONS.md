# Decisiones técnicas

## 2026-11-30 — No importar factores genéricos de reutilización

- La revisión de EPA WARM v16 confirma que la estimación de reducción en la fuente se calcula comparando escenarios y factores específicos de material; se conserva como referencia metodológica, no como factor mexicano de Paradise.
- El estudio de André (2024) sobre chaquetas reutilizadas demuestra que funcionalidad, frecuencia real de uso, desplazamiento imperfecto y rebote pueden cambiar el resultado. Ese caso sueco tampoco se extrapola a las categorías del marketplace.
- Decisión: mantener CO₂ equivalente, agua ahorrada y residuos/materiales evitados como no disponibles hasta contar con metodología y fuente compatibles con México y datos suficientes para seleccionar el escenario. Los conteos internos y el peso declarado siguen siendo métricas de actividad, no beneficios ambientales. No registrar eventos estimados por defecto.
- Referencias: [EPA WARM v16](https://www.epa.gov/system/files/documents/2024-01/warm_management_practices_v16_dec.pdf); [André 2024, Journal of Industrial Ecology](https://link.springer.com/article/10.1111/jiec.13475). El detalle y alcance están en `docs/ENVIRONMENTAL_IMPACT.md`.

## 2026-11-29 — hCaptcha para Supabase Auth

- El proveedor de CAPTCHA cambia de Cloudflare Turnstile a hCaptcha porque el Site Key entregado pertenece a hCaptcha.
- El cliente carga el SDK de hCaptcha y envía su token una sola vez mediante `captchaToken` a Supabase Auth. La aplicación no realiza una segunda verificación.
- Las pruebas locales usan únicamente la pareja oficial de claves hCaptcha de prueba. Producción requiere configurar la Secret Key correspondiente directamente en Supabase Auth; nunca guardarla en Next.js, Vercel ni Git.
- El cambio pasó pruebas E2E en Supabase Auth local con passcode oficial de prueba y rechazo de token falso. La Site Key pública existe en Vercel Production según lectura sin descifrar; Auth hCaptcha y SMTP Production siguen sin verificarse. Las pruebas no se ejecutan contra Production.

## 2026-11-30 — Catálogo de factores ambientales

- Se separa la propuesta de un factor de su aprobación: la persona que lo propone no puede revisarlo, y una segunda persona con admin+AAL2 decide usando un motivo catalogado.
- El catálogo conserva versiones, fuente HTTPS, fecha de consulta, metodología, alcance, vigencia e incertidumbre. La primera migración crea solo estructura; no se agregan coeficientes sin una fuente aplicable verificada.
- Los factores aprobados aún no alimentan cálculos. La Fase 14 queda pendiente de metodología, eventos elegibles, agregación y reversión sin doble conteo.

## Catálogo: administración auditable y desactivación controlada (2026-11-30)

- Las categorías no se eliminan desde el panel: transacciones guardan snapshots y publicaciones pueden referenciarlas históricamente. El administrador puede crear/editar/ordenar y desactivar; PostgreSQL impide desactivar si existen publicaciones activas, en revisión o reservadas.
- Las mutaciones usan RPC distintas de creación y edición porque el generador de tipos de Supabase mapea UUID a `string` aun si el parámetro SQL aceptara NULL. El helper privado mantiene el caso de creación sin exponer una firma ambigua al cliente.
- El historial conserva snapshots JSONB mínimos de campos públicos del catálogo. Un no-op se guarda en la clave de idempotencia, pero no activa el trigger `updated_at` ni crea una falsa edición en bitácora.

## 2026-11-28 — Rebuild circular

1. **Monolito modular:** mantener Next.js App Router y organizar producto por features; no añadir microservicios sin una necesidad demostrada.
2. **Base remota (decisión reemplazada):** inicialmente se propuso crear un proyecto aislado y preservar el Supabase anterior; el propietario cambió esa decisión el 2026-11-29 y autorizó sustituir el esquema de la misma Paradise Production. El estado aplicado se registra en la decisión de corte más abajo.
3. **Ramas locales:** conservar el original en backup/paradise-inmobiliaria-2026-11-28 y trabajar en rebuild/paradise-circular.
4. **Idioma y moneda:** interfaz inicial en español de México y MXN; instantes almacenados consistentemente en UTC.
5. **Pagos:** proveedor simulado para la etapa académica; sin tarjetas reales ni custodia.
6. **Impacto:** publicar únicamente indicadores con factores y metodología respaldados; sin datos disponibles no se inventan métricas.
7. **Despliegue:** no usar la rama de producción actual hasta validar y obtener autorización específica.
## 2026-11-28 — presentación inicial

- Se usan route groups de App Router para compartir layouts por audiencia sin agregar prefijos a las URLs.
- El tema guarda una preferencia (`system`, `light` o `dark`) separada del tema resuelto (`light` o `dark`). Un script pequeño en el `<head>` aplica el tema antes del primer render; si se elige `system`, cambios de `prefers-color-scheme` se reflejan en la página.
- Los colores de interfaz se centralizan como tokens CSS semánticos. Los estilos globales usan esos tokens, mientras que los colores de la paleta se mantienen en `src/styles/tokens.css`.
- La portada comunica alcance y estado. No incluye CTA que prometa catálogo, registro o transacciones antes de implementar esas funciones.

## 2026-11-28 — Base de datos circular

- El diseño usa migraciones imperativas timestamped con Supabase CLI: la carpeta activa parte vacía, y los cambios deben quedar versionados y revisables.
- Las pruebas funcionales y de escritura se ejecutan en la pila local; las migraciones versionadas ya verificadas pueden sincronizarse incrementalmente al ref existente autorizado. Nunca usar Production para E2E, filas de prueba o resets adicionales.
- `profiles` contendrá solo campos públicos; correo y preferencias privadas se separan. La asignación de `admin` requiere un bootstrap fuera del cliente y auditoría; no se confía en `raw_user_meta_data`.
- `listing-images` permanece privado. El Route Handler reescribe los uploads como WebP sin metadata y no permite escritura directa del navegador. URLs firmadas de cinco minutos solo se emiten para fotos visibles o, bajo admin+AAL2, para moderación de artículos pendientes; no se publican objetos de publicaciones rechazadas.
- El ER y las cardinalidades están documentados en `docs/DATABASE.md`; no se considera implementado hasta aplicar/reproducir migraciones y probar RLS/Storage.
- El alta Auth usa `private.handle_auth_user_created()` para crear perfil, preferencias, rol base `user` y consentimientos versionados de forma atómica. Ignora rol en metadata de usuario y no habilita por sí sola actividad comercial.

## 2026-11-29 — Catálogo público Fase 08

- El feed público consulta `marketplace_listings`, vista `security_invoker` con RLS subyacente y solo artículos `active` de categorías activas. Una ficha para estados no públicos responde como no encontrada.
- La búsqueda usa `tsvector` español generado en PostgreSQL e índice GIN parcial. Las condiciones de búsqueda se validan antes y se envían como filtros tipados; orden/página tienen allowlist y límites.
- La vista no expone `seller_id`, correo, estado interno ni coordenadas. La verificación del vendedor se deriva a una señal booleana de una función `SECURITY DEFINER` con `search_path` vacío.
- Las fotos permanecen en el bucket privado y se sirven con enlaces firmados de cinco minutos. El municipio/estado existente se trata como aproximación; radio geográfico queda pendiente de datos autorizados, consentimiento y política de precisión/retención.
- El primer catálogo verificado fue local únicamente. No se usaron MCP, Supabase remoto, GitHub, Vercel, push o deployment.

## 2026-11-29 — Favoritos y ubicación Fase 08

- Favoritos son una relación privada por `(user_id, listing_id)`, no un snapshot del producto. Se derivan dueño/fecha en base, no admiten UPDATE y solo permiten agregar artículos activos de otra cuenta. RLS permite lectura/borrado al dueño.
- La lista resuelve publicaciones visibles en la vista pública, en lote y con paginación. Si el artículo deja de estar activo, conserva la relación removible pero oculta su título, precio e imágenes.
- Decisión en el checkpoint inicial de favoritos: no recolectar coordenadas hasta definir una interacción autorizada, precisión y retención. Quedó supersedida por la política técnica descrita en “Ubicación aproximada y radio del catálogo Fase 08”.
- El bloque se probó solo en la pila local. No se aplicó migración al proyecto Supabase anterior ni a otro remoto.

## 2026-11-29 — Fechas del catálogo Fase 08

- Los filtros `from`/`to` describen días calendario de la zona de plataforma, centralizada inicialmente como `America/Mexico_City`; la persistencia permanece en `timestamptz` UTC.
- La fecha inicial es inclusiva y el final se implementa como inicio exclusivo del día posterior local. Esto evita asumir un offset UTC fijo y respeta cambios históricos de horario en la zona.
- Un índice parcial `(created_at DESC, id) WHERE status = 'active'` sirve el feed global y el rango de fecha sin indexar estados fuera del catálogo.
- La migración y la conversión de límites se verificaron solo en Supabase/Node locales.

## 2026-11-29 — Ubicación aproximada y radio del catálogo Fase 08

- Se habilita PostGIS local y se guarda una zona opcional del artículo en esquema privado a dos decimales (~1 km), nunca en la vista pública. GiST acelera `ST_DWithin`; la RPC devuelve ID, distancia entera y conteo, sin latitud/longitud.
- El dueño registra la zona al pulsar acción explícita desde una publicación activa; puede quitarla. La base la borra al salir el artículo de `active` o al eliminarlo.
- El visitante pulsa la acción y concede permiso del navegador; la coordenada se redondea en cliente y servidor, no se persiste ni va en URL/analytics/logs de aplicación y solo vive en memoria de la página. El resultado no expone coordenadas.
- Este comportamiento fue una decisión técnica derivada de los requisitos de ubicación autorizada, aproximación y privacidad; se probó solo con coordenadas sintéticas y Supabase local. El permiso del navegador no equivale a aprobación legal del aviso/retención. Evaluar límites de abuso/costo por IP antes de la publicación pública.
- La migración `20261129081810_listing_approximate_geolocation.sql` se aplicó solo localmente. No hubo MCP, operación remota, push, PR o deploy.

## 2026-11-29 — Contrato inicial de mensajería Fase 09

- La conversación se identifica por publicación y comprador, liga al vendedor dueño con una FK compuesta y conserva el título como snapshot. Sus dos participantes son filas de solo lectura desde la API; se crean en la misma transacción de inicio.
- Los mensajes son registros append-only, legibles únicamente por miembros de una conversación activa y enviables solo mediante RPC con `auth.uid()`, cuenta comercial elegible, idempotencia y cupo atómico. Cada persona controla su cursor de lectura y archivo; bloquear detiene envíos entre ambas cuentas sin borrar el historial.
- Se usa Postgres Changes privado sobre la tabla ya persistida, con RLS propia de topic y RLS de filas. No se emiten Broadcast con texto libre ni se inserta desde el cliente en `realtime.messages`. Supabase documenta que la autorización de canales privados se calcula al unirse y se cachea por la conexión; por eso los mensajes conservan otra policy de fila y la sesión del cliente limpia el canal en logout.
- Reportar guarda una referencia a mensaje/usuario y un motivo codificado, sin duplicar el cuerpo. No se crea policy general para administradores; la revisión de evidencia necesitará una operación justificada, MFA y auditoría en la fase administrativa.
- Documentación oficial consultada: [Realtime Authorization](https://supabase.com/docs/guides/realtime/authorization), [Subscribing to Database Changes](https://supabase.com/docs/guides/realtime/subscribing-to-database-changes), [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security). El changelog de noviembre de 2026 indica que el esquema `realtime` está bloqueado contra DDL personalizado, aunque las policies en `realtime.messages` siguen permitidas; la implementación no añadirá objetos a ese esquema.
- Estado del contrato: el esquema, RLS/RPC, bandeja y pruebas pgTAP están verificados solo en la pila local. DAL, interfaz y pruebas de entrega entre sesiones siguen pendientes.

## 2026-11-29 — Lectura eficiente de la bandeja Fase 09

- La bandeja se obtiene con `list_my_conversations(p_limit)` `SECURITY INVOKER` y conserva RLS de lectura del usuario. Devuelve una fila por conversación, datos públicos mínimos del otro participante, preview de hasta 160 caracteres, mensajes entrantes posteriores al cursor propio y estado de archivo; limita el resultado a 1–100 filas.
- No se añade un endpoint privilegiado ni se descargan historiales completos para mostrar el inbox. El detalle de conversación consultará mensajes por página bajo RLS.
- Migración `20261129184007_circular_messaging_inbox.sql` y pruebas pgTAP aplicadas solo localmente. `supabase test db` pasó 11 archivos/398 checks; no hubo cambios remotos.

## 2026-11-29 — Contrato de ofertas y reservas Fase 10

- Cada propuesta es una fila `offers`; una contraoferta crea otra fila ligada a la propuesta anterior y la cambia a `countered`. Hay como máximo una oferta `pending` por conversación. La vigencia inicial es de 24 horas; las RPC de oferta/decisión materializan `expired` al operar, sin depender de Cron.
- Ambos participantes pueden proponer; solo quien recibe una oferta puede aceptarla o rechazarla y solo quien la envía puede retirarla. Una contraoferta aceptada conserva como comprador a `conversations.buyer_id`, aunque el vendedor haya iniciado la contraoferta.
- La aceptación toma locks en orden publicación → oferta y, dentro de la misma transacción, acepta la oferta, captura snapshot desde PostgreSQL, crea la operación `pending_payment` y cambia la publicación activa a `reserved`. Un índice parcial impide más de una transacción abierta por publicación; repetir una petición idempotente devuelve el resultado previo.
- F10 implementa únicamente la espera de pago y la cancelación antes del pago. La cancelación devuelve la publicación a `active` si el vendedor continúa elegible; si dejó de serlo, queda `paused`. Pagos, entregas y finalización dependerán de F11 y posteriores.
- El cierre externo es un registro `externally_closed` separado, con precio autodeclarado y sin comprador Paradise, oferta, pago, comisión ni ingreso de plataforma. Actualiza la publicación a `sold`, pero los reportes financieros futuros deben excluirlo.
- RLS deja lectura a participantes y no concede escrituras directas. Las funciones toman identidad de `auth.uid()`, vuelven a validar email/verificación/cuenta activa y bloqueos; historial de ofertas y transacciones es append-only.
- Migraciones F10 `20261129204410`, `20261129205148`, `20261129210017`, `20261129210256` y `20261129215615` aplicadas incrementalmente a localhost y al Paradise Production autorizado. pgTAP pasó 12 archivos/497 checks; DAL, acciones, interfaz y E2E local cubren el flujo pre-pago y la carrera concurrente entre dos sesiones. Pagos, reembolso, entrega y finalización siguen pendientes de F11 y siguientes.
- Las tres funciones `SECURITY DEFINER` de mutación fijan `search_path=''`, verifican actor/participación/estado y conceden EXECUTE solo a `authenticated`; no hay escritura directa de cliente. Los avisos del advisor se documentan como riesgo a revisar en cambios futuros, no como permiso público.
- Los avisos de éxito de envío no prometen notificaciones: la aplicación tiene aviso transaccional para mensajes, pero aún no para ofertas. La otra parte puede ver una oferta al abrir la conversación.

## 2026-11-29 — Destino Supabase confirmado por el propietario

- Se reemplaza la decisión inicial de crear un proyecto aislado para la base principal: Paradise Circular usará el mismo proyecto Supabase `fqrzfulabbjvcdusrvhu` que utilizaba la aplicación inmobiliaria.
- El propietario autorizó un reset único de los esquemas de usuario y la aplicación de las migraciones locales existentes. Se confirmó que el corte destruye los datos de la app anterior y que no hay backup físico/PITR remoto disponible.
- Después del reset remoto se observó `auth.users` en 0 (antes eran 7). Storage conservó cuatro buckets, incluido `property-images` privado con 18 objetos; no se realizó una operación separada sobre Storage.
- La app de Vercel puede dejar de funcionar tras el corte hasta que se valide y publique la nueva aplicación. Development y Preview deben seguir aislados de Production.

## 2026-11-28 — Autenticación local

- Turnstile se integra mediante la opción CAPTCHA nativa de Supabase Auth. La aplicación envía cada token una sola vez a la operación correspondiente; no realiza una segunda verificación externa.
- La confirmación de correo está obligatoria. Las pruebas utilizan Supabase local, Mailpit y claves públicas dummy de Turnstile; no representan configuración remota o de producción.
- El callback PKCE mantiene el host del site URL configurado al intercambiar el código, preservando cookies host-only. El destino `next` solo acepta rutas internas normalizadas.
- El perfil público omite correo y datos privados. Editar el perfil usa sesión servidor y RLS; guardar el rol admin desde `user_metadata` no tiene efecto.
- Se configuró rate limiting nativo de Supabase Auth para signup/sign-in, verificación de tokens, refresh y correo en el entorno local. No es una medición ni configuración de producción; debe revisarse por ambiente antes de operar.

## 2026-11-28 — Verificación demo local (VERIFICADA EN LOCAL)

- El cliente no obtiene policy directa ni URL firmada para `identity-documents`. El servidor valida rol confiable y AAL2, registra el acceso y sirve bytes con `no-store`; Supabase documenta que la expiración del token de signed URL no invalida inmediatamente una copia cacheada.
- Solo se admite localmente un PNG ficticio sin PII mediante SHA-256 exacto; Sharp lo decodifica, aplica límites y lo reescribe como JPEG sin metadata. El modo exige Supabase loopback y se desactiva con `PARADISE_DEPLOYMENT_ENV=production` o en Vercel.
- Las decisiones son append-only, revisor distinto del solicitante, auditoría minimizada y proxy protegido. E2E HTTP local probó preview `no-store`, fail-closed si falla el cierre de auditoría, borrado tras decisión y Cron autenticado que elimina un objeto vencido. Los plazos de 7/90 días son técnicos y no tienen revisión legal; la tarea de Vercel y Supabase remotos queda sin verificar.
- Migraciones `20261129011735`, `20261129014122` y `20261129015503` quedaron aplicadas en Supabase local sin reset. La protección de concurrencia y el guard que conserva metadata si el objeto aún existe se añadieron como migraciones forward.
- TOTP está habilitado en `supabase/config.jsonc`; Auth local se reinició preservando volumen y el E2E completó enrolamiento y reto MFA al volver a iniciar sesión.

## 2026-11-30 — Verificación real en Production

- A solicitud del propietario, Production incorpora un flujo separado del fixture local: recoge nombre completo, fecha de nacimiento, domicilio e imagen, con autorización electrónica explícita y propósito limitado a verificación.
- Los datos declarados viven en `private.verification_identity_details`; no se agregan al perfil. El bucket sigue privado, la carga/lectura ocurre en servidor y el personal requiere alcance `verification` más MFA AAL2. Cada consulta de detalles y cada entrega de imagen se audita sin guardar el contenido en eventos.
- Sin OCR, reconocimiento facial ni biometría. Documento y campos se marcan para purga 24 horas tras la decisión; Cron horario implica que la eliminación física se ejecuta en el siguiente ciclo y reintenta fallos. Metadata/auditoría mínima se conserva hasta 90 días.
- La página de privacidad describe esta operación y conserva la advertencia de borrador pendiente de revisión profesional. La autorización de producto del propietario no se presenta como validación jurídica.
- La migración local `20261201002536_real_identity_verification_flow.sql` se registró en Supabase Production como `20261201003711`; la verificación read-after-write observó el esquema nuevo, bucket privado y cero documentos/solicitudes. Lint, typecheck y build pasan. No se subió ningún documento real.

## 2026-11-28 — Fotos y moderación de publicaciones

- Las fotos se cargan una a la vez por Route Handler con límite multipart de aplicación de 4 MiB + 64 KiB. Sharp decodifica JPEG/PNG/WebP, limita dimensiones/píxeles y reescribe WebP sin metadatos antes de almacenar en el bucket privado.
- La metadata y el orden solo cambian mediante RPC restringidas al servidor. Si la metadata no se puede completar tras cargar un objeto, el handler intenta compensar borrando el objeto; el flujo E2E cubre upload, reorder y delete en loopback.
- La revisión de fotos pendientes requiere admin+AAL2 y URL firmada temporal. La cola usa repositorio server-only y excluye publicaciones del administrador; la RPC también prohíbe auto-moderación.
- Estas rutas se probaron solo con la pila local. El límite local no acredita límites ni configuración de Vercel; no se realizó deployment.

## 2026-11-29 — Política de publicaciones y catálogo de fase 07

- La política inicial de artículos prohibidos es conservadora y propia de la plataforma. Sus referencias oficiales y límites están en `docs/LISTING_POLICY.md`; requiere revisión profesional antes de operar comercialmente, y no sustituye asesoría legal.
- Cada envío a moderación requiere aceptar `listing-policy-2026-11-28-v1`. La casilla se valida en Server Action, una RPC con ejecución únicamente para `service_role` registra el consentimiento y el trigger SQL es la última barrera. No se permite INSERT directo desde el cliente.
- «Duplicar como borrador» crea una publicación nueva para la persona dueña de la fuente y copia sus campos comerciales; no copia imágenes, por lo que se vuelven a cargar y revisar. Los artículos nunca se cambian a reservado/vendido fuera del flujo transaccional futuro.
- La preview y el historial de precios son privados del dueño. El catálogo público, búsqueda y enlace de denuncia desde la ficha pertenecen a Fase 08.
- Fase 07 se verificó solo en Supabase local con datos sintéticos. No hubo proyecto remoto nuevo, migración remota, push ni deployment.

## 2026-11-29 — Contrato de reseñas de transacción Fase 12

- Cada participante de una transacción interna `completed` puede enviar una reseña dentro de los 14 días del evento `completed` del historial comercial. La base deriva quién escribe y quién recibe desde `buyer_id`/`seller_id`; el cliente no elige esos participantes.
- Cada parte puede dejar una reseña por transacción. La calificación (1–5) y el comentario son inmutables tras el envío; no se permiten auto-reseñas ni reseñas de transacciones canceladas, externas o no completadas.
- Para reducir represalias, ambas reseñas se vuelven visibles juntas al recibirse la segunda; si solo se envía una, se publica al cerrar la ventana de 14 días. Una moderación que oculta una reseña no revela el comentario privado de la otra.
- La persona reseñada puede publicar una respuesta de 5–500 caracteres una sola vez después de que la reseña sea pública. La respuesta y el cuerpo se ocultan cuando la moderación oculta la reseña.
- Una cuenta comercial elegible puede reportar una reseña pública con motivo codificado y detalles acotados. Reportes y eventos de moderación son privados y append-only donde corresponda. Resolver requiere `admin` + AAL2 y excluye al reportante, al autor y a la persona reseñada.
- El catálogo público de reseñas y métricas expone únicamente nombres de usuario/nombre público, rol comercial, estrellas, comentario, respuesta y conteos/promedio por rol. No expone IDs de transacción, correo o estados comerciales privados. Los promedios se derivan de vistas; no hay campos editables de reputación en perfiles.
- Este contrato es una decisión técnica del marketplace y no sustituye políticas legales de moderación, retención o derecho de réplica; revisar esas políticas antes de operar comercialmente.

## 2026-11-29 — Sincronización del esquema Fase 12

- Se aplicaron al mismo proyecto Paradise Production (`fqrzfulabbjvcdusrvhu`) las cuatro migraciones F12 forward-only, en orden y sin reset ni fixture. MCP confirmó los nombres y registró versiones `20261130001443`, `20261130001444`, `20261130001445` y `20261130001510`; no coinciden con los prefijos locales, por lo que futuras sincronizaciones deben revisar `list_migrations` y evitar un `db push` que intente duplicarlas.
- Verificación posterior de solo lectura: 37 tablas públicas con RLS, vistas/grants de reputación presentes, grants mínimos de las RPC y cero usuarios Auth/datos de negocio. La semilla de 13 categorías ya coincidía; no había filas locales de negocio que transferir.
- No se probaron flujos de negocio remotos ni se modificaron Auth, Storage, Vercel o GitHub; no hubo push o deploy. El cambio de esquema no publica la nueva interfaz.

## 2026-11-29 — Auditoría inicial del panel Fase 13

- Se conserva el rol existente `admin` y AAL2 como barrera para el primer bloque del panel. El guard y las RPC validan en servidor/base; no se concede acceso global a las tablas financieras o transacciones para construir gráficos.
- El dashboard inicial devolverá solo agregados: usuarios por estado, verificaciones pendientes, publicaciones por estado, transacciones internas completadas, volumen bruto y comisión simulada separados, reportes abiertos y tendencias reales por fecha. Las series sin datos quedan vacías/0, sin filas de demostración.
- La revisión inicial confirma que aún no existe `audit_logs`, `app_settings` o `user_permissions`; el estado de cuenta vive en `private.account_controls`. En el primer bloque se priorizan el dashboard y un log de admin append-only; cambios a cuentas y permisos se diseñarán con historial y no auto-modificación.
- Auditoría realizada sobre Supabase local. No se cambió Production, Auth, Storage, Vercel o GitHub.

## 2026-11-29 — Dashboard agregado Fase 13

- La interfaz administrativa consume una sola RPC `admin_dashboard_summary`, no consultas directas globales a perfiles, transacciones o ledger. La función verifica admin, email confirmado, AAL2 y cuenta activa dentro de PostgreSQL y devuelve DTO minimizado.
- Los agregados y montos mayores se serializan como cadenas base-10 para preservar precisión. El periodo permitido se limita a 7, 30 o 90 días; ventas se agrupan por historial de finalización UTC. Conversión permanece no disponible hasta contar con metodología real.
- Se muestran ventas externas separadas de transacciones internas; pagos y comisiones llevan marca de simulación y no afirman cobro de dinero. No se incluyeron muestras cuando las tablas están vacías.
- Migración `20261130003543_admin_dashboard_summary.sql` validada con pgTAP local y aplicada por MCP al mismo ref confirmado `fqrzfulabbjvcdusrvhu`; MCP registra `20261130005852`. No se modificaron Auth/Storage ni datos de negocio.

## 2026-11-29 — Directorio de cuentas y auditoría Fase 13

- `/admin/usuarios` expone solo datos públicos mínimos, estado de correo booleano y estado actual de verificación; no expone emails o documentos. Se limita búsqueda a prefijos literales y paginación bounded.
- Cambios de cuenta pasan por una RPC transaccional con admin activo+AAL2+correo confirmado validado en PostgreSQL. No admite auto-cambio, destino con rol admin, cierre definitivo ni motivo libre. No-op no crea evento; reactiva solo con motivo aprobado.
- La bitácora privada conserva UUID pseudónimo, acción, resultado, valores previos/nuevos y motivo catalogado. `UPDATE`/`DELETE` se bloquean por trigger; los eventos persisten tras la eliminación de un perfil. El proceso legal debe definir su retención antes de operación comercial.
- Migración `20261130010911_admin_audit_account_controls.sql` se aplicó localmente y a Production con MCP; el historial remoto la registra como `20261130012822`. Solo fue una sincronización de esquema, sin cuentas ni filas de auditoría remotas.

## 2026-11-30 — Reportes financieros Fase 13

- El reporte financiero es una RPC server-authorized para admin global, activo, correo confirmado y AAL2; no se exponen tablas financieras a las políticas de lectura normales de clientes.
- La página y CSV excluyen correo y estado bancario; solo muestran usernames, estados comerciales, MXN y etiquetas explícitas de simulación. Los montos viajan como cadenas de centavos enteros para preservar exactitud. La descarga limita resultados a 5,000 filas y defiende contra fórmula CSV.
- Los cortes por categoría/vendedor se definen como ventas internas completadas y su SQL filtra esos estados en el origen del agregado. Cierres externos no suman al bruto/comisión Paradise. Una migración forward-only corrige este alcance sin editar el reporte ya aplicado localmente.
- La tasa cambia de inmediato según `clock_timestamp()` de PostgreSQL; se crea una regla nueva inmutable, el snapshot por transacción no cambia y `client_request_id` evita duplicados. Un no-op se registra para que la repetición sea estable pero no crea una tasa ni un evento de cambio.
- Las migraciones financieras están aplicadas localmente y a la misma Production; MCP confirma estructura/grants/RLS, no comportamiento transaccional remoto. No se efectuaron cambios a Auth, Storage, GitHub, Vercel, cobros reales ni filas de negocio.
- El advisor Security todavía identifica tres vistas públicas `SECURITY DEFINER` de perfiles de reputación existentes en F12. La intención de esas vistas es publicar solo opiniones elegibles; se mantiene un pendiente de auditoría F18 porque el modo invoker no está habilitado y el advisor lo marca ERROR.

## 2026-11-30 — Identidad pública configurable

- No se creó un `app_settings` JSON genérico: se usó una tabla singleton privada con columnas tipadas para nombre, eslogan y correo oficial. Límites y feature flags no se expondrán hasta que estén conectados a reglas ejecutables.
- Se ofrece una RPC pública de proyección para que marca, metadata y pie reflejen el valor guardado; el correo queda opcional y vacío por defecto, sin inventar un canal de soporte.
- Cambios y requests usan snapshots JSON controlados, append-only e idempotencia. El UUID del actor se conserva internamente pero se excluye del DTO administrativo; solo el alias público aparece en el historial.
- Las dos migraciones se aplicaron por MCP al mismo proyecto después de pgTAP y validación local. MCP asignó timestamps remotos nuevos; futuras actualizaciones se comparan por nombre y no con `db push`.
