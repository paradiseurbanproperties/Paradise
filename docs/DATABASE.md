# Base de datos

## Estado

Estado verificado el 2026-11-30: Supabase Production (`fqrzfulabbjvcdusrvhu`) registra 67 migraciones tras añadir la verificación real (`20261201003711`). El inventario detallado de las migraciones anteriores se conserva como corte histórico y localhost no se reconsultó en este bloque. La migración local `20261130053130_environmental_factor_catalog.sql` aparece en Production como `20261130061258 environmental_factor_catalog`; `20261130064409_public_listing_verification_visibility.sql` como `20261130064514`; `20261130070051_public_circular_impact_summary.sql` como `20261130070157`; y `20261130070629_personal_circular_impact_summary.sql` como `20261130070711`. Las dos últimas añaden conteos públicos y personales de transacciones internas completadas sin factores científicos. La migración local `20261130072037_own_review_data_export.sql` aparece en Production como `20261130072114`; su RPC exporta exclusivamente reseñas propias sin grant SELECT directo a `reviews`. Las locales `20261130072526_account_deletion_requests.sql` y `20261130072900_anonymize_deletion_request_events.sql` figuran remotamente como `20261130072646` y `20261130072924`; añaden solicitudes y auditoría privadas sin borrado automático. La local `20261130073249_admin_account_deletion_queue.sql` figura remotamente como `20261130073348`; ofrece una cola de solo lectura para personal de cuentas AAL2. La local `20261130074438_transaction_dispute_requests.sql` figura remotamente como `20261130074541`; crea casos y eventos privados de disputas, con apertura idempotente por participante de una transacción interna y lectura de casos propios. Abrir un caso no modifica la transacción ni el pago. La cola y resolución administrativas usan las locales `20261130075110_admin_transaction_dispute_resolution.sql` y `20261130075200_fix_admin_dispute_listing_title.sql` (remotas `20261130075310` y `20261130075311`); la segunda corrige el nombre del título en el snapshot sin editar una migración aplicada. Resolver tampoco altera pagos o estados comerciales. La migración local `20261130075741_participant_dispute_visibility.sql` (remota `20261130075822`) permite a ambos participantes leer el mismo caso y resolución mediante RPC, manteniendo la tabla privada. La local `20261130080002_reported_circular_weight_summaries.sql` (remota `20261130080112`) suma en gramos solo el peso aproximado declarado en snapshots de ventas internas completadas; no lo presenta como residuos evitados. La migración `20261130080821_dispute_in_app_notifications.sql` (remota `20261130081104`) agrega avisos privados al abrir/cerrar casos y RPC para consulta y marcado de lectura. La migración local `20261130130426_admin_dashboard_sales_breakdown.sql` amplía `admin_dashboard_summary` con volumen y ventas completadas por periodo/categoría, a partir de snapshots internos. Se agregaron cinco tablas ambientales en `private`, todas con RLS y sin grants directos de SELECT/INSERT para `anon` ni `authenticated`. No se ejecutaron RPC comerciales con datos reales, no se editaron migraciones aplicadas y no se hizo otro reset.

Production mantiene 13 categorías, la regla inicial de comisión de 1,000 bps y la identidad pública Paradise. En este bloque se observaron tres cuentas Auth y cero solicitudes/documentos de identidad; no se copiaron fixtures ni se subieron imágenes. Storage conserva cuatro buckets y 18 objetos privados legacy `property-images`; no se modificó.

### F15 — cierre de cuenta

Las migraciones `20261130133102_account_closure_processing.sql`, `20261130133945_fix_account_closure_username.sql` y `20261130134203_prevent_closed_account_deletion_reopen.sql` agregan estados `processing/completed`, bitácora de assets y RPC separadas para titular, administración AAL2 y `service_role`. El inicio bloquea transacciones/disputas abiertas y ofertas pendientes, pseudonimiza el perfil, archiva listings, redacta mensajes y limpia datos efímeros. El finalizador exige cuenta cerrada y todos los objetos marcados como borrados; elimina metadata de documentos/fotos y conserva transacciones y auditoría. Auth se deshabilita mediante soft-delete irreversible. Aplicadas localmente sin reset; MCP aplicó incrementalmente a `fqrzfulabbjvcdusrvhu` como `20261130134637`, `20261130134708` y `20261130134719` (Production: 66 migraciones). Verificados RLS y grants: anon no ejecuta, `authenticated` no finaliza, solo `service_role` puede finalizar. pgTAP local `account_closure.test.sql` PASS 20. No se procesaron solicitudes ni archivos reales remotos.

### F16 — vistas agregadas de publicaciones

La migración local `20261130135546_admin_listing_detail_view_metrics.sql` está aplicada en Production como `20261130135910` (66 migraciones). `private.listing_detail_view_counts` agrega solicitudes por listing/hora UTC sin almacenar visitantes; RLS está habilitado y no tiene grants de API. El servidor incrementa solo para publicaciones activas, no para el propio vendedor. `admin_listing_conversion_summary(7|30|90)` compara solicitudes de detalle con ventas internas completadas dentro del periodo. La razón se trunca hacia abajo al punto base entero; cero vistas devuelve null. El test financiero focal PASS 133 checks y reconcilia 1 venta / 2 solicitudes = 50%. No se insertaron eventos remotos.

Storage no se elimina al reconstruir las tablas: siguen existiendo cuatro buckets, incluido el bucket privado legacy `property-images` con 18 objetos. Su limpieza es una operación separada y no se hizo.

### Identidad pública general

`private.platform_identity_settings` es una fila singleton con nombre, eslogan, correo oficial opcional, actor de actualización y timestamp. `private.platform_identity_change_requests` ofrece idempotencia UUID; `private.platform_identity_audit_events` guarda snapshots anterior/nuevo con trigger append-only. Las tres tablas tienen RLS y no reciben grants directos de los roles API.

`get_public_platform_identity()` expone solo nombre, eslogan y correo oficial, que son datos públicos deliberados. `admin_get_platform_identity()` y `admin_set_platform_identity(...)` vuelven a verificar admin activo, correo confirmado y AAL2. El DTO administrativo devuelve alias público del actor, nunca su UUID; el público no recibe historial, actor ni timestamp. Las RPC fijan `search_path=''`.

Auditoría anon del 2026-11-30: `get_public_platform_identity()` devuelve exactamente la proyección comercial pública documentada; `search_marketplace_nearby(...)` limita coordenadas a dos decimales, radio a 1/5/10/25/50 km, páginas a 1–100, máximo 24 filas y distancia a kilómetros enteros. `is_public_listing_seller_verified(uuid)` se mantuvo ejecutable para que la vista pública invocadora funcione, pero su lectura inicial podía revelar el distintivo de una publicación activa en categoría retirada. La migración `public_listing_verification_visibility` añadió el requisito `categories.is_active`; pgTAP verifica el caso anon con el UUID conocido de un fixture, el cual no aparece en el catálogo. La nueva definición remota, propietario `postgres`, `search_path=''` y grant `anon` se verificaron por lectura MCP.

F13 granular añade `private.admin_permission_grants`, protegida con RLS y sin grants directos a `anon`, `authenticated` o `service_role`. `private.user_has_admin_scope` y `private.current_user_has_active_aal2_admin_permission` resuelven el acceso delegado y exigen cuenta activa, correo confirmado y AAL2. `public.get_my_admin_access` devuelve únicamente los alcances de la sesión autenticada; `admin_list_permission_assignments` y `admin_set_user_permission` requieren admin global+AAL2, no permiten autoasignación y generan eventos minimizados en `private.admin_audit_events`. La lista de cuentas incluye delegados como staff y evita cambios de estado sobre ellos. `accounts`, `verification` y `moderation` se aplican en RPC y policies; no hay scopes asignables de finanzas/soporte. PgTAP local F13 granular: 17 archivos/794 checks PASS. Las dos migraciones quedaron aplicadas en Production; se verificaron catálogo/RLS/grants por lectura, sin probar RPC con cuentas remotas.

La RPC `admin_dashboard_summary(smallint)` retorna un DTO JSON agregado y acotado; `private.current_user_is_active_aal2_admin()` exige admin, correo confirmado, AAL2 y cuenta activa. Ambas funciones fijan `search_path` vacío; el RPC se ejecuta solo por `authenticated`. Montos y conteos se convierten a texto antes de serializar, sin pérdida de precisión, y no incluye correos/UUIDs. pgTAP local: 15 archivos/688 aserciones. La verificación remota fue de historial/grants de solo lectura; no se ejecutó la función con una cuenta real.

F13 añade `private.admin_audit_events`, con RLS habilitado y sin grants API. Sus eventos minimizados son append-only; se emiten en la transacción de cambio de estado, no para no-ops. `admin_list_accounts(text,text,smallint,integer)` devuelve una página de nombres públicos, correo confirmado como booleano, estado, verificación actual y si la cuenta tiene rol admin; no devuelve el email ni rutas de documentos. `admin_set_account_status(uuid,text,text)` impide auto-cambio, objetivo administrador, cierre definitivo y motivo libre; reactiva únicamente con motivo aprobado. `admin_recent_audit_events(smallint,integer)` presenta una página al personal autorizado sin exposición directa de la tabla. Las tres RPC fijan `search_path=''`, exigen la guarda admin+correo confirmado+AAL2+cuenta activa y solo otorgan EXECUTE a `authenticated`; anon/service_role no ejecutan. pgTAP completo local tras F13: 16 archivos/743 checks; Production solo se consultó en modo read-only tras aplicar el esquema, con cero perfiles y eventos.

## Diseño por fases

### Fase 13 — catálogo de factores ambientales

La migración `20261130053130_environmental_factor_catalog.sql` crea cinco tablas en `private` para factores versionados, solicitudes idempotentes, revisiones, auditoría e historial de activación. No carga valores ni calcula impacto. `admin_list_environmental_factor_catalog`, `admin_submit_environmental_factor` y `admin_review_environmental_factor` solo conceden EXECUTE a `authenticated` y vuelven a comprobar admin global, cuenta activa, correo confirmado y AAL2. La persona autora no puede revisar su propio factor. Los montos decimales se conservan como valores PostgreSQL `numeric` y el DTO los representa como texto. pgTAP local cubre permisos, estados, versionado, auditoría e idempotencia. MCP confirma la migración como `20261130061258`, cinco tablas con RLS y sin grants API directos; no se probaron RPC con una cuenta Auth remota.

El esquema se definirá desde cero con UUID, claves foráneas, constraints, índices, timestamps UTC, historial auditable y transacciones atómicas donde exista riesgo de concurrencia. Los módulos se agregarán solo cuando la fase los necesite: perfiles/verificación, categorías/publicaciones, conversaciones, ofertas/transacciones, pagos simulados, reseñas y eventos de impacto.

Toda tabla expuesta tendrá RLS y policies acordes al acceso real. Funciones privilegiadas tendrán search_path fijo y grants mínimos. Los montos usarán unidades menores enteras o decimal exacto; no flotantes.

### Modelo inicial propuesto

El siguiente diagrama describe cardinalidades del dominio previsto; no significa que las tablas ya existan. Se crearán en migraciones por fase y solo cuando la fase las implemente.

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : "extiende"
    AUTH_USERS ||--o{ USER_ROLES : "asignaciones confiables"
    AUTH_USERS ||--o{ USER_CONSENTS : "aceptaciones"
    AUTH_USERS ||--o{ VERIFICATION_REQUESTS : "solicitudes"
    VERIFICATION_REQUESTS ||--|{ VERIFICATION_DOCUMENTS : "archivos privados"
    VERIFICATION_REQUESTS ||--o{ VERIFICATION_REVIEWS : "decisiones"
    AUTH_USERS ||--o{ VERIFICATION_REVIEWS : "revisa"

    CATEGORIES o|--o{ CATEGORIES : "subcategorías"
    PROFILES ||--o{ LISTINGS : "vende"
    CATEGORIES ||--o{ LISTINGS : "clasifica"
    LISTINGS ||--o{ LISTING_IMAGES : "imágenes"
    LISTINGS ||--o| LISTING_APPROXIMATE_LOCATIONS : "zona privada optativa"
    LISTINGS ||--o{ LISTING_PRICE_HISTORY : "precios"
    LISTINGS ||--o{ LISTING_STATUS_HISTORY : "estados"
    PROFILES ||--o{ FAVORITES : "guarda"
    LISTINGS ||--o{ FAVORITES : "favoritos"

    LISTINGS ||--o{ CONVERSATIONS : "referencia"
    PROFILES ||--o{ CONVERSATIONS : "comprador o vendedor"
    CONVERSATIONS ||--o{ MESSAGES : "contiene"
    PROFILES ||--o{ MESSAGES : "envía"
    LISTINGS ||--o{ OFFERS : "recibe"
    PROFILES ||--o{ OFFERS : "comprador"

    LISTINGS ||--o{ TRANSACTIONS : "snapshot comercial"
    PROFILES ||--o{ TRANSACTIONS : "comprador o vendedor"
    OFFERS o|--o| TRANSACTIONS : "puede originar"
    TRANSACTIONS ||--o{ TRANSACTION_STATUS_HISTORY : "transiciones"
    TRANSACTIONS ||--o{ PAYMENTS : "intentos"
    PAYMENTS ||--o{ PAYMENT_EVENTS : "eventos idempotentes"
    TRANSACTIONS ||--o{ COMMISSIONS : "tasa congelada"
    TRANSACTIONS ||--o{ REVIEWS : "reseñas verificadas"

    ENVIRONMENTAL_FACTORS ||--o{ ENVIRONMENTAL_IMPACT_EVENTS : "factor versionado"
    TRANSACTIONS ||--o{ ENVIRONMENTAL_IMPACT_EVENTS : "impacto elegible"
    AUTH_USERS ||--o{ NOTIFICATIONS : "recibe"
    AUTH_USERS ||--o{ REPORTS : "denuncia"
    TRANSACTIONS o|--o{ DISPUTES : "puede originar"
    AUTH_USERS ||--o{ AUDIT_LOGS : "actor"
```

### Reglas de diseño

- **Identidad y perfil:** `profiles.id` comparte UUID con `auth.users.id` y se elimina en cascada al borrar la identidad. Solo contiene atributos públicos; correo, teléfono, consentimientos y preferencias privadas van en relaciones separadas. `user_roles` no se edita desde el cliente ni se deriva de `raw_user_meta_data`.
- **Verificación:** cada intento crea una `verification_request`; sus archivos son objetos privados y los cambios de estado son decisiones inmutables en `verification_reviews`. Se conserva solo el resultado y metadatos mínimos. La política de retención/eliminación se documenta antes de habilitar cargas.
- **Publicaciones:** `listings` separa condición física y estado comercial. Precio e historial usan unidades monetarias menores enteras (`price_minor bigint`) y moneda explícita; las imágenes guardan object key y metadata, no URLs firmadas. FKs de autor, categoría y publicación tendrán índices.
- **Conversación F09 (esquema implementado y verificado localmente):** `conversations` es única por publicación/comprador; FK compuesta fija que el vendedor sea dueño de la publicación y el título queda como snapshot. `conversation_participants` contiene buyer/seller, cursor de lectura y archivo por persona; las filas solo se crean desde RPC. `messages` es append-only, tiene UUID idempotente por remitente, FK al participante, límite 2,000 caracteres e índices de timeline/no leídos. Clientes solo tienen SELECT bajo RLS participante+cuenta activa; no hay INSERT/UPDATE/DELETE ni acceso admin general.
- **Bloqueos/reportes F09:** `user_blocks` solo permite lectura de la fila creada por el usuario y se cambia mediante `set_conversation_blocked`; cualquier bloqueo entre ambas cuentas impide nuevos envíos y no elimina el historial. `conversation_reports` referencia conversación, usuario y mensaje opcional, registra código y texto acotado sin copiar el cuerpo y solo es legible por quien reportó. Acciones block/unblock/report generan eventos mínimos en `private.conversation_audit_events`; contadores agregados del rate limit están en `private.message_send_limits`, inaccesibles a roles API.
- **Mutaciones y límites F09:** `start_listing_conversation` requiere comprador/vendedor activos, correo confirmado, identidad aprobada, publicación activa y distinta de la propia; crea conversación, dos participantes y primer mensaje en una transacción. `send_conversation_message` valida membership, elegibilidad, bloqueo, texto, clave idempotente y 20 mensajes por usuario/ventana fija de 60 segundos. El exceso responde `rate_limited` y no inserta mensaje. RPC separadas marcan lectura y archivo. Grants EXECUTE se conceden solo a `authenticated`; funciones privilegiadas usan `SECURITY DEFINER`, `search_path=''`, auth.uid y grants explícitos.
- **Bandeja F09:** `list_my_conversations(p_limit)` es `SECURITY INVOKER` y consulta conversaciones, participantes, perfiles públicos y mensajes bajo las policies del usuario autenticado. Devuelve preview recortado a 160 caracteres, cantidad de mensajes entrantes posteriores al cursor y estado de archivo propio; limita el tamaño a 1–100 para evitar historial completo y lecturas N+1.
- **Realtime F09:** `public.messages` se añade a `supabase_realtime`. El cliente escucha INSERT filtrado por hilo abierto en topic privado `conversation:<uuid>`, hace SELECT bajo RLS al suscribirse/reconectar y limpia el canal al desmontar o cerrar sesión. Policy SELECT sobre `realtime.messages` autoriza únicamente temas de conversaciones donde la sesión sea participante activo; RLS de `public.messages` aplica también al payload entregado. No hay policy INSERT en `realtime.messages` ni uso de Broadcast para el cuerpo. Un E2E local observó entrega en ambas direcciones con dos sesiones y un tercero recibió 404 al abrir el hilo. El proyecto remoto futuro deberá desactivar `Allow public access`; el ajuste remoto no se ha podido comprobar.
- **Notificaciones F09:** `notifications` contiene destinatario, remitente, tipo, referencia al mensaje y timestamps; no replica el texto. Un trigger crea un aviso por mensaje en la misma transacción y la clave única impide duplicados. RLS solo permite `SELECT` propio; `list_my_notifications` es invoker, y `mark_notifications_read` es una RPC de dueño con lote máximo 100. El topic privado `notifications:<userId>` usa autorización por UID; el payload de cambio lleva IDs y estado, y el cliente refresca los datos consultando bajo RLS.
- **Evidencia local F09:** migraciones `20261129171434_circular_messaging.sql`, `20261129182702_circular_messaging_rpc_fix.sql`, `20261129184007_circular_messaging_inbox.sql` y `20261129191502_circular_message_notifications.sql`; `supabase test db` pasó 11 archivos/423 checks en PostgreSQL local 17.12. La prueba focal observó avisos en dos sesiones, marcado leído y 404 para tercero. Ninguna migración fue aplicada a un proyecto remoto; falta la regresión E2E completa tras añadir notificaciones.
- **Transacción:** almacena buyer, seller, listing, importe, moneda, tasa de comisión y snapshot del artículo acordados. La reserva actualiza publicación y crea transacción dentro de una operación atómica. Un índice parcial impide más de una transacción abierta por publicación.
- **Pagos/finanzas:** pagos separados del estado comercial; eventos del proveedor simulado con clave única idempotente. Comisión y neto se calculan en backend usando puntos base enteros (10% = 1,000 bps) y redondeo `numeric` exacto; el snapshot no cambia cuando la regla se modifica.
- **Impacto:** factores incluyen fuente, método, alcance, vigencia e incertidumbre. Eventos elegibles se vinculan a la transacción una sola vez; reversas son eventos compensatorios, no edición destructiva del ledger.
- **Auditoría:** eventos sensibles registran actor/acción/recurso/resultado y campos minimizados; nunca documentos, secretos, mensajes completos ni datos de tarjeta.

`listing_approximate_locations` es una relación opcional uno a uno con `listings`; su clave primaria/FK `listing_id` garantiza que cada artículo tenga como máximo una zona guardada y que la eliminación del artículo la elimine en cascada.

### Entrega por fases

| Fase | Grupo que se incorpora | Dependencia principal |
| --- | --- | --- |
| 04 | perfiles públicos, roles confiables, preferencias/consentimientos y categorías base | proyecto aislado y migración reproducible |
| 05–06 | sesión/perfil privado y casos de verificación/documentos | Auth, políticas y retención probadas |
| 07–08 | publicaciones, imágenes, historial, búsqueda y favoritos | categorías y permisos de vendedor |
| 09–10 | conversaciones/mensajes, ofertas, reservas y transacciones | participantes y máquina de estados |
| 11–12 | pagos simulados, eventos idempotentes, comisión, ledger y reseñas | transacciones comprobables |
| 13–16 | administración/moderación, privacidad/disputas, impacto y analítica | historial financiero y comercial confiable |

Este orden evita crear tablas sin casos de uso. Cada fase añadirá sus políticas, índices, constraints y pruebas en el mismo cambio.

### Invariantes transaccionales previstas

- No hay self-purchase: `buyer_id <> seller_id` y la operación de compra comprueba que el usuario actual sea `buyer_id`.
- La reserva reclama la publicación mediante una actualización condicional de estado y crea la transacción en la misma transacción SQL. Índice parcial único sobre `listing_id` en estados comerciales abiertos evita que dos ofertas aceptadas reserven a la vez.
- `transaction_status_history` registra cada transición autorizada; el cliente no puede escribir `paid`, comisión, moneda, comprador ni vendedor.
- Solo se permite una reseña por participante y transacción; el servidor verifica que la transacción esté completada y que el autor sea comprador o vendedor.
- `payment_events.provider_event_id` es único; duplicados son idempotentes. No existe columna para PAN/CVV/tarjeta real.
- `environmental_impact_events` usa factor/version y unique keys por transacción/indicador, con reversas compensatorias para no contar dos veces ni borrar el historial.

### Fase 10 — ofertas, reserva y transacciones

Diseño y base SQL verificados en Supabase local (2026-11-29):

- `offers` representa cada propuesta en una conversación. `parent_offer_id` enlaza contraofertas; al insertar una respuesta hija la oferta pendiente anterior pasa a `countered`. Un índice parcial limita a una oferta `pending` por conversación. Cada solicitud tiene UUID de idempotencia único por remitente y vence a las 24 horas; las RPC materializan la expiración sin depender de un job.
- La oferta guarda importe en centavos MXN, emisor, destinatario, vencimiento y estado. Ambos participantes pueden proponer; solo el destinatario puede aceptar/rechazar y solo el emisor retirar. La identidad comercial del comprador permanece en la conversación.
- `transactions` conserva canal `internal|external`, publicación, conversación/oferta aceptada si corresponde, comprador opcional, vendedor, precio acordado, precio de lista snapshot, snapshot de categoría y artículo, moneda y estado. El snapshot se construye desde filas autoritativas y su núcleo comercial no se puede actualizar.
- Una aceptación toma lock de `listings` antes de `offers`. La misma transacción SQL actualiza oferta, inserta `transactions(status='pending_payment')`, registra historial y pasa `listings.status` de `active` a `reserved`. Un índice parcial único evita más de una operación abierta del mismo artículo.
- El trigger posterior a insertar una operación interna o externa rechaza, dentro de esa misma transacción, las demás ofertas `pending` de cualquier conversación ligada al artículo; registra `listing_unavailable` y actor nulo. Una falla de integridad revierte tanto la operación como la reserva/cierre. La función de historial normaliza `reject`/`withdraw` a `rejected`/`withdrawn`.
- En F10 solo se permite cancelar `pending_payment`; ambas partes pueden solicitarlo. El artículo vuelve a `active` si el vendedor sigue habilitado; de lo contrario pasa a `paused`. Los estados de pago, entrega y finalización esperan la integración simulada de F11.
- El cierre fuera de Paradise produce un registro terminal `externally_closed`, con el precio autodeclarado, sin buyer/offer/conversation y sin entidad de pago o comisión. No debe sumarse a volumen pagado, ingreso, comisión cobrada o impacto verificado.
- RLS permite SELECT solo a participantes respectivos; `anon` y `authenticated` carecen de INSERT/UPDATE/DELETE directo. RPC de escritura revalidan sesión, email confirmado, verificación aprobada, cuenta activa, publicación activa y ausencia de bloqueo. Historiales no admiten update/delete.

Migraciones locales incrementales: `20261129204410_circular_offers_transactions.sql`, `20261129205148_circular_offer_transaction_rpcs.sql`, `20261129210017_close_pending_offers_on_listing_close.sql`, `20261129210256_normalize_offer_history_reason_codes.sql` y `20261129215615_offer_transaction_fk_indexes.sql`. No se editan después de aplicarse. `supabase test db` pasó 12 archivos/497 checks en `127.0.0.1:54322`; cubre roles, RLS/grants, idempotencia, contraofertas, snapshot, reserva/cancelación, cierre externo, ofertas competidoras, historiales append-only y cuatro índices parciales válidos. El E2E local con dos participantes cubre aceptación concurrente en HTTP y cancelación/cierre externo.

### Fase 11 — pagos simulados y comisiones (esquema verificado local/remoto)

- `commission_rules` versiona la tasa en puntos base y comienza con 1,000 bps. `commissions` congela tasa, base, comisión y neto al crear una transacción interna; se usa `bigint` en centavos y redondeo half-up exacto.
- `payments` limita proveedor/modo al simulador Paradise; `payment_events` tiene ID de evento único; `refunds` es idempotente; `financial_ledger` conserva asientos append-only solo simulados y una constraint diferida exige balance por evento.
- Cliente/API no puede escribir entidades financieras directamente. RLS permite solo lectura de participantes donde corresponde; regla de comisión, ledger y eventos internos carecen de lectura cliente. `process_simulated_payment` y `refund_simulated_payment` solo se ejecutan con `service_role`. La app debe obtener el actor desde `auth.getUser`, volver a comprobar buyer/transaction y enviar un escenario Zod desde server-only; importes/tasa/resultado económico se recalculan en DB.
- La máquina agrega `paid`, `awaiting_delivery`, `delivered`, `completed`, `refunded`; el historial registra la creación más cada transición. El comprador no puede completar antes de entrega; el vendedor marca entrega; reembolso simulado solo antes de ella. Una cancelación previa a pago no crea asientos.
- Migraciones locales: `20261129222057_simulated_payments_commissions.sql`, `20261129223525_extend_transaction_statuses_for_simulated_payments.sql` y `20261129223610_keep_simulated_payment_timestamps_monotonic.sql`. Las correcciones son forward-only: se extendió la constraint antigua de estados y se evitó retroceso de timestamp en un intento recién insertado. PgTAP local: 13 archivos/581 checks PASS; `db lint --schema public --fail-on error`: sin errores.
- Las tres migraciones se aplicaron al proyecto remoto por MCP. Las versiones registradas allí fueron `20261129223859`, `20261129223900`, `20261129223901` con los nombres correspondientes; el MCP genera sus propios timestamps. La comprobación remota encuentra 34 tablas públicas con RLS, comisión 10%, cero usuarios/operaciones/pagos/ledger y 13 categorías. No se copiaron fixtures o datos de negocio. No se verificó comportamiento transaccional real remoto.
- El proveedor `server-only`, las Server Actions Zod y los controles de pago/entrega/reembolso se integraron al panel de conversación y pasaron un E2E local con dos participantes. Esto demuestra solo la pila local; Production se verificó por esquema, grants y recuentos read-only.

### Fase 12 — opiniones y reputación (verificada localmente y sincronizada a Production)

- `reviews` liga una sola opinión por participante a una transacción interna `completed`; la ventana cierra a los 14 días de la última transición a completada. El trigger valida participantes, roles cruzados, cuenta activa, correo confirmado e identidad aprobada; autor, transacción, calificación y comentario quedan inmutables.
- `private.transaction_reviews_are_public(uuid)` libera las opiniones juntas al existir las dos o al cumplirse 14 días. Los perfiles consumen únicamente `public_profile_reviews` y `public_profile_review_stats`; se exponen alias/nombres públicos, rol, estrellas, comentario, respuesta y estadísticas, sin UUID de transacción ni correo.
- `respond_to_transaction_review` permite una respuesta pública única a la persona reseñada después de la publicación. `report_transaction_review` limita a diez reportes por cuenta cada 24 horas, bloquea reportes abiertos duplicados y conserva únicamente motivo/detalles acotados.
- `review_reports` y `review_moderation_events` tienen RLS y grants mínimos. La cola y RPC de resolución requieren admin+AAL2, cuenta activa y ausencia de conflicto con reportante, autor y persona reseñada. Los eventos de moderación son append-only; los clientes no tienen escrituras directas a estas tablas.
- `get_conversation_review_state(uuid)` devuelve solo el estado de la persona autenticada respecto de sus transacciones de esa conversación; el comentario recibido aparece solo después de su liberación pública.
- `public_profile_transaction_stats` presenta únicamente conteos agregados por alias y rol (`buyer|seller`) para transacciones internas completadas; no devuelve IDs, artículos o importes. El historial privado `/cuenta/operaciones` consulta rows de `transactions` separadamente por buyer y seller bajo RLS y muestra snapshots solo a los participantes.
- Migraciones locales forward-only: `20261129232704_transaction_reviews_reputation.sql`, `20261129233850_inline_review_visibility_in_public_views.sql`, `20261129234240_mark_conversation_review_state_volatile.sql`, `20261130000646_public_profile_transaction_stats.sql`. La corrección de visibilidad evita conceder ejecución a un helper sobre IDs arbitrarios; la corrección de volatilidad corresponde a la consulta de elegibilidad dinámica.
- PgTAP local: 14 archivos/642 aserciones PASS. `db lint --schema public --fail-on error`: exit 0; quedan cuatro avisos `extra` previos en funciones de imágenes y reembolso.
- MCP de solo lectura confirmó las cuatro versiones remotas y los tres views de reseñas/conteos. Las vistas públicas tienen `security_barrier=true` y grants SELECT deliberados; las tablas base de reseñas no tienen SELECT para `anon` ni `authenticated`. Las cinco RPC F12 se ejecutan solo como `authenticated` y fijan `search_path=''`; `anon` no tiene EXECUTE. Las 37 tablas públicas tienen RLS. No se hicieron escrituras de negocio ni pruebas E2E remotas.
- Revisión focal de seguridad (2026-11-30): las tres vistas públicas operan bajo el dueño `postgres` para proyectar reseñas y conteos mínimos sobre tablas privadas. La matriz local bajo `anon` y tercera cuenta autenticada verifica que solo las vistas publicadas son accesibles y que las tablas fuente/filas transaccionales no son enumerables; pgTAP completo pasa 22 archivos/1,058 checks. Los avisos del advisor siguen presentes porque la semántica de estas vistas es `SECURITY DEFINER`; no se modificó la base remota.

### Tipos, índices y autorización

- PK/FK UUID; timestamps `timestamptz` en UTC; estados como `text` más `CHECK` para cambios evolutivos; `text` limitado en servidor y con checks de dominio cuando corresponda; dinero `bigint` en centavos o `numeric` exacto.
- Índices en FKs usadas para joins/cascadas y columnas de ownership en policies; compuestos/únicos en rutas de lectura y prevención de duplicados. F10 añade índices parciales válidos a `offers(parent_offer_id, conversation_id)`, `offer_status_history(actor_id)`, `transactions(offer_id, conversation_id)` y `transaction_status_history(actor_id)` para FKs opcionales/compuestas.
- RLS se habilita en todas las tablas del esquema expuesto `public`; grants de tablas son mínimos y se diferencian de policies de filas. `auth.uid()` se envuelve en subconsulta donde aplique; policies UPDATE llevan `USING` y `WITH CHECK`.
- `src/types/database.types.ts` se genera con Supabase CLI desde el esquema PostgreSQL local y se regenera tras cambios de migración; no se infieren tipos manualmente.
- Vistas públicas usarán `security_invoker = true` en PostgreSQL 15+; documentos sensibles vivirán en bucket privado y nunca dependerán de una URL permanente.
- Cada función privilegiada se mantendrá fuera del esquema expuesto cuando sea posible, con `search_path` fijo y EXECUTE revocado a roles no requeridos. Se evitarán `SECURITY DEFINER` hasta que un caso de uso lo justifique.

### Buckets previstos

`avatars` es público para lectura; el propietario administra objetos bajo su carpeta UID. `listing-images` es privado, solo acepta WebP hasta 4 MiB y no tiene escritura directa del cliente; su policy SELECT exige metadata ligada a publicación visible o acceso del dueño. Falta implementar el handler que valida y reescribe binarios. `identity-documents` es privado, limitado a JPEG y 4 MiB, y no tiene policies cliente de SELECT/INSERT/UPDATE/DELETE. El servidor carga solo la salida reescrita desde el fixture exacto y un proxy auditado atiende la revisión admin+AAL2 con `no-store`. `dispute-evidence` se añadirá con disputas. La metadata de publicación y verificación es autoritativa; los binarios no se copian a PostgreSQL.

Estado tras Fase 06, VERIFICADO EN LA BASE LOCAL: migraciones `20261129011735_identity_verification.sql`, `20261129014122_verification_access_race_guard.sql` y `20261129015503_verification_purge_storage_guard.sql` añaden solicitudes, metadata mínima, historial append-only, eventos de acceso y purga. RLS limita lecturas a propietario o admin+AAL2; funciones SECURITY DEFINER fijan `search_path` y tienen grants explícitos. No hay policies directas para el bucket de identidad. El guard de purga conserva metadata si el objeto sigue en Storage.

### Modelo de Fase 06 (demo local y Production)

- `verification_requests` conserva estado de demo, expiry y timestamps; índice parcial evita dos solicitudes pendientes. El RPC requiere email confirmado, path UUID propio, metadata de Storage consistente y límite de tres envíos por 24 h. El status no lo edita el cliente.
- `verification_documents` liga una solicitud a una object key UUID aleatoria, JPEG y tamaño; filename original y datos extraídos no se guardan. Storage no permite acceso directo al cliente.
- `verification_reviews` conserva decisión/código de motivo append-only; el revisor difiere del solicitante. El RPC verifica `user_roles.admin` y `auth.jwt()->>'aal' = 'aal2'` en cada llamada.
- `verification_document_access_events` registra intento, resultado, denegación o purga, con actor/request/document UUID minimizados, motivo codificado y byte count; no persiste URL, token, path, bytes ni texto libre. Un advisory lock aplica límite de 20 accesos administrativos por hora.
- La vista previa sale de un Route Handler server-only que valida admin+AAL2, registra intento, lee Storage con service key del servidor, agrega resultado y sirve JPEG con `Cache-Control: private, no-store`; no emite un token firmado reutilizable. Una guardia SQL bloquea completar una lectura tras cerrar la solicitud.
- Upload local admite solo el PNG sintético `public/demo/verificacion-ficticia.png` por SHA-256, decodifica con Sharp, limita dimensiones y reescribe JPEG sin EXIF/ICC. El modo requiere flag explícito y URL Supabase loopback; se desactiva con `PARADISE_DEPLOYMENT_ENV=production` y en Vercel.
- Solicitudes pendientes vencen técnicamente a 7 días; al cerrar se fija el binario como vencido y la acción intenta borrarlo enseguida. Un Cron con `CRON_SECRET` reintenta objetos vencidos; E2E local comprobó eliminación por HTTP. Metadata, revisiones y eventos se purgan a los 90 días. No se probó el Cron de Vercel ni Supabase remoto. Los valores no son política legal aprobada.
- Migración Production `20261201003711_real_identity_verification_flow`: permite `is_demo=false`, añade `private.verification_identity_details` (nombre, fecha de nacimiento, domicilio, versión/fecha de consentimiento y retención) y una tabla privada de eventos de acceso sin PII. No hay grants directos; el RPC autenticado `read_identity_verification_details` exige `verification`+AAL2 y solo revela solicitudes pendientes ajenas. `get_my_verification_data` exporta únicamente los campos aún retenidos de la propia cuenta. La decisión final establece `retention_at = now() + 24 hours`; el Cron horario usa Storage API y borra primero el objeto, y la función finalizadora luego elimina los datos privados. El historial mínimo se purga a los 90 días.
- La migración se registró en Production como `20261201003711`; el archivo del repo usa `20261201002536_real_identity_verification_flow.sql`. Read-after-write observó ambas tablas privadas, ambos RPC, bucket `identity-documents` privado y cero requests, metadata y objetos. No se escribió documento/fixture en Production.

E2E HTTP local verificó la cola, proxy, auditoría positiva y fail-closed, decisión y eliminación por Storage API y Cron. El proyecto remoto anterior no se consultó ni modificó para esta fase; no se admite operación con documentos reales.

### Modelo de Fase 07 (verificado localmente)

- `listings` conserva vendedor, categoría, campos del artículo, precio en centavos enteros MXN, condición física, tipo de circularidad, entrega y estado comercial separado. Checks limitan textos, precio, peso, moneda y opciones de entrega; los índices sirven ownership, catálogo por categoría/precio y cola de moderación.
- `listing_images` conserva ruta aleatoria bajo `uid/listing_id/image_id.webp`, alt text, posición, tamaño y dimensiones; hay máximo de diez posiciones por restricción. Binarios no se guardan en PostgreSQL.
- `listing_price_history` y `listing_status_history` se llenan con triggers y no tienen grants de escritura para el cliente. Guardan actor y reloj de cambio; se usan valores de reloj de pared para ordenar eventos dentro de una transacción.
- `listing_reports` conserva la referencia nullable a la publicación y a sus participantes, el título snapshot, el motivo, los detalles, el estado y la resolución. Un índice parcial permite solo un caso abierto por reportante/publicación. `listing_report_events` registra el envío y cada decisión append-only; su borrado ocurre en cascada con el reporte para permitir la limpieza local de pruebas.
- `listing_policy_acceptances` conserva una fila por persona y versión de la política, con `accepted_at` generado por PostgreSQL. El cliente no tiene `INSERT`, `UPDATE` ni `DELETE`; una Server Action valida la casilla y llama `accept_current_listing_policy`, RPC SECURITY DEFINER de ejecución exclusiva para `service_role`, que exige una cuenta activa y correo confirmado. `private.require_listing_policy_acceptance()` bloquea la transición a `pending_review` si falta la versión actual `listing-policy-2026-11-28-v1`.
- `private.account_controls` mantiene estado de cuenta no modificable desde la API. La RPC de elegibilidad exige cuenta activa, email confirmado y solicitud de verificación más reciente aprobada. `transition_listing` bloquea la fila, revisa ownership, admin+AAL2, impide auto-moderación y restringe transiciones a la máquina definida.
- Las migraciones `20261129030422`, `20261129032421`, `20261129032747`, `20261129035501_listing_image_reordering.sql`, `20261129041152_listing_moderation_storage_access.sql` y `20261129051323_listing_reports.sql` crean el modelo, el orden de imágenes, lectura admin+AAL2 de pendientes y el flujo de denuncias. `20261129055541_listing_policy_acceptance.sql` añade consentimiento versionado y trigger; `20261129061102_listing_policy_server_acceptance.sql` elimina la escritura directa y limita la RPC al servidor.
- `listing-images` es privado y permite lectura pública únicamente si una publicación está visible; el propietario puede leer sus propias fotos. Un admin AAL2 puede leer fotos en revisión para moderar. No hay grants directos de escritura desde clientes.
- `supabase test db` pasó 6 archivos/245 aserciones. Cubren RLS, ownership, historial, transiciones, aceptación vigente/no falsificable, rechazo con motivo, AAL1/AAL2, no autoaprobación, visibilidad, RPC server-only para fotos y privacidad/flujo de reportes. `db lint --schema public --fail-on error` terminó sin errores; reportó tres advertencias `extra` por variables usadas para bloquear filas en los RPC de imágenes.
- Upload, orden y borrado se probaron por HTTP E2E local con PNG sintético, MIME declarado falsamente, Storage y metadata real; también se verificaron IDOR y vista firmada en cola de moderación. El frontend nunca recibe el `service_role`.
- La revisión de reportes se probó en local: un usuario activo crea un reporte de publicación activa ajena; RLS separa reportante, vendedor y moderación AAL2; un administrador con conflicto propio no consulta ni resuelve el caso; la decisión registra evento y puede retirar la publicación. No existe rate limit global por IP y la retención legal de detalles está pendiente.
- Fase 07 se verificó localmente el 2026-11-29. La reserva/venta queda deliberadamente para Fase 10; el catálogo y enlace directo a reportes quedan para Fase 08. No hubo aplicación remota.

### Modelo de Fase 08 — catálogo y favoritos (verificados localmente)

- `listings.search_document` es una columna generada almacenada que pondera el título y la descripción con configuración española. `listings_active_search_document_idx` es GIN parcial, por lo que los borradores, rechazos y estados no disponibles no entran al índice del feed.
- `marketplace_listings` es una vista `security_invoker`: anon/authenticated conservan RLS en publicaciones, categorías, perfiles e imágenes. La vista omite ID del vendedor, correo, estado interno, coordenadas y rutas de documentos; solo añade una señal `seller_verified` booleana derivada por una función `SECURITY DEFINER` con `search_path` vacío y ejecución restringida.
- La vista incluye únicamente publicaciones `active` y categorías activas. Las fichas consultan la misma vista, así que un UUID ajeno, pausado, reservado, vendido, pendiente o de categoría desactivada no sirve como vía de acceso a una publicación pública.
- Fotos permanecen en el bucket privado `listing-images`; se firman por 300 segundos desde el servidor y Storage RLS limita la lectura a objetos asociados con publicaciones visibles o del dueño.
- `20261129064425_public_catalog_search.sql` y `20261129071847_marketplace_favorites.sql` se aplicaron en localhost sin reset. Las pruebas nuevas cubren vista/grants/índice, privacidad, visibilidad, identidad booleana, imagen, FTS anónimo y acceso de favoritos por propietario.
- Categorías guardan `parent_id`, pero no hay subcategorías iniciales. `20261129081810_listing_approximate_geolocation.sql` habilita PostGIS en `extensions` y añade `private.listing_approximate_locations`: latitud/longitud `numeric` a dos decimales (~1 km), geography generada e índice GiST. No se guardan domicilios ni coordenadas de precisión completa.
- La tabla de ubicación tiene RLS sin policies ni grants directos, incluso para los roles API. `set_my_listing_approximate_location`, `get_my_listing_approximate_location` y `clear_my_listing_approximate_location` son RPCs `SECURITY DEFINER`, `search_path` vacío y ejecución exclusiva para `authenticated`; cada una vuelve a validar propietario y publicación activa. Un trigger elimina la fila al salir la publicación de `active`; el borrado de la publicación también la elimina por FK.
- `search_marketplace_nearby` valida coordenadas ya redondeadas, radio permitido, filtros, orden y página; `ST_DWithin` usa la columna geography con GiST y solo considera publicaciones activas de categorías activas. Es una RPC pública con grant limitado que devuelve `listing_id`, `distance_km` entero y `total_count`, nunca coordenadas. El servidor consulta la vista pública por lote de IDs y firma imágenes agrupadas, evitando N+1.
- La ubicación del visitante solo se pide tras pulsar un botón; requiere permiso del navegador, se redondea antes de la Server Action y otra vez en servidor. No se coloca en URL, base de datos, almacenamiento local, analytics ni logs de aplicación; el componente la conserva solo en un `useRef` mientras la página está abierta. Esto describe el comportamiento local del código, no una evaluación legal de consentimiento.
- `favorites` tiene PK `(user_id, listing_id)`, `user_id`/`created_at` del servidor, índices por propietario/fecha y listing, RLS habilitado y grants mínimos. Authenticated puede leer y borrar solo lo propio; insertar solo `listing_id`; la policy requiere artículo activo de otro vendedor. No hay UPDATE ni lectura anon. No se guardan snapshots de título/precio. Al cambiar el artículo a inactivo la relación sigue disponible para que el dueño la quite; la UI no expone sus datos de publicación.
- `/cuenta/favoritos` pagina 24 elementos, consulta relaciones propias y resuelve artículos activos en un lote sobre la vista segura. Los registros sin publicación visible se presentan como genéricos removibles. No existe caché de recomendaciones.
- `20261129074806_marketplace_publication_date_filter.sql` añade `listings_active_created_at_idx (created_at DESC, id) WHERE status = 'active'`. Sirve el feed global ordenado y los rangos de fecha, sin alterar filas ni hacer backfill. `from` usa `created_at >= inicio_local_UTC`; `to` usa `created_at < inicio_del_día_siguiente_UTC`, con límites construidos por la zona horaria configurada en la app.
- `20261129081810_listing_approximate_geolocation.sql` completa las 18 migraciones activas locales. `supabase test db` pasó 10 archivos/324 aserciones; la prueba geográfica cubre RLS/grants, GiST, resultados sin coordenadas, radios/filtros, acceso del dueño, redondeo y borrado al pausar. No se aplicó remotamente.

### DDL fundacional en borrador

La primera migración incorpora `profiles`, `user_roles`, `user_preferences`, `user_consents` y `categories`; crea checks e índices de dominio, un trigger de `updated_at`, grants por operación y RLS. Incluye las 13 categorías iniciales como catálogo de producto, no como datos de demostración. No confía en metadata editable del usuario y no incluye datos privados de identidad, publicaciones, pagos o archivos. El tercer archivo, `20261128234302_auth_profiles_and_consents.sql`, añade el trigger `private.handle_auth_user_created()` que crea perfil, rol base `user`, preferencias y dos consentimientos versionados al alta Auth. Valida `username`/`displayName` y exige las versiones actuales de los borradores; ignora cualquier rol que envíe el cliente. La función usa `search_path` vacío y revoca ejecución directa a roles de API.

Perfiles contienen únicamente nombre visible, username, biografía, clave de objeto de avatar y municipio aproximado; no guardan correo, dirección exacta, insignias ni contadores editables. Consentimientos son append-only: el cliente solo puede leer los propios y el servidor de confianza será el único escritor; `accepted_at` usa el reloj de PostgreSQL. Preferencias solo son visibles para su propietario. Las categorías activas son legibles públicamente; no hay permisos de escritura para clientes.

Las dieciocho migraciones activas fueron aplicadas al stack local; las suites reúnen 324 aserciones en diez archivos. El smoke HTTP Storage previo cubrió objetos sintéticos y aislamiento de cuentas. Los tipos TypeScript se regeneraron desde el esquema local. `db lint` de `public` no encontró errores; conserva tres advertencias `extra` previas de RPCs de imagen. El análisis de `storage` reportó patrones dinámicos en funciones instaladas por Supabase, fuera de estas migraciones.

## Migraciones

El proyecto usará migraciones imperativas versionadas creadas por la CLI con nombres descriptivos; el árbol `supabase/schemas/` no está configurado. Cada cambio será reproducible desde un entorno limpio y no se editarán migraciones ya aplicadas. Las 26 migraciones históricas se conservan fuera de la ruta activa en archive/real-estate/supabase/migrations y no se deben ejecutar para crear el esquema nuevo.

La pila local se ejecuta con Supabase CLI 3.4.0 temporal vía `pnpm dlx` y Podman rootless. En esta máquina se excluyen `logflare,vector`; Postgres y los servicios de prueba quedaron saludables. El historial local contiene 27 migraciones aplicadas; la suite pgTAP actual pasa 497 aserciones. El proyecto MCP disponible está enlazado al mismo Paradise Production autorizado para el corte; no se usa para cargar datos de prueba.

## Referencias de implementación

- [Flujo local de Supabase CLI](https://supabase.com/docs/guides/local-development/cli-workflows)
- [Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [Control de acceso de Storage](https://supabase.com/docs/guides/storage/security/access-control)

## Destino remoto y corte de esquema

El propietario confirmó el 2026-11-29 que Paradise Circular utilizará el proyecto Supabase existente `fqrzfulabbjvcdusrvhu` (Production) y autorizó un único reset. Se ejecutó `pnpm dlx supabase@3.4.0 db reset --remote=fqrzfulabbjvcdusrvhu --yes`, que descartó los esquemas de aplicación anteriores y aplicó las migraciones activas y `supabase/seed.sql`.

Antes del corte se verificó que el ref responde como `Paradise`, que las 22 migraciones locales hasta `20261129191502` están aplicadas en localhost y que el `db push --dry-run` dirigido al mismo ref enumera exactamente esas 22 migraciones. El inventario remoto previo registró 26 tablas públicas inmobiliarias, 7 usuarios Auth, un bucket privado `property-images` con 18 objetos, PostgreSQL 17.12 y ningún backup físico disponible (PITR desactivado). Se generaron dumps de esquema locales; no se exportaron los datos personales remotos porque el propietario acepta perderlos.

El reset inicial quedó verificado el 2026-11-29; el esquema se mantuvo después sincronizado incrementalmente con Production sin más reset. Estado final verificado por MCP y CLI: 27 migraciones hasta `20261129215615`, 27 tablas públicas con RLS, 13 categorías y cero tablas inmobiliarias. Local y remoto tienen los mismos conteos en las tablas funcionales revisadas: `profiles`, `listings`, `messages`, `offers`, `transactions` y `notifications` están vacías; `auth.users` remoto cuenta 0. La base local no tenía usuarios, publicaciones ni operaciones de negocio que copiar; las 13 categorías provienen del seed y ya coinciden remotamente. No se cargaron filas sintéticas/E2E ni credenciales. Storage conservó cuatro buckets y 18 objetos privados en `property-images`; no se hizo limpieza de archivos. No ejecutar pruebas de producto con escritura en Production. Preview y Development deben permanecer aislados.

Los cuatro índices parciales nuevos de F10 se confirmaron válidos en remoto. El advisor health no muestra hallazgos; performance conserva 14 FKs preexistentes sin índice y Security presenta tres avisos sobre RPC F10 `SECURITY DEFINER`. La inspección SQL confirmó `search_path=''`, EXECUTE solo para `authenticated`, denegación a `anon` y `service_role`, y autorización derivada de `auth.uid()`. Un `db push --dry-run` posterior falló al autenticar `cli_login_postgres`; el historial remoto MCP/CLI y la consulta de índices ya confirmaban las migraciones aplicadas. No se transfirieron Storage, usuarios Auth ni datos personales desde localhost.

### Fase 13 — finanzas administrativas (localhost y esquema Production)

- `private.admin_commission_change_requests` es append-only, con RLS y sin grants de lectura/escritura a roles de API. Guarda UUID de idempotencia, actor, tasa solicitada, regla resultante y si hubo cambio efectivo. `commission_rules.change_request_id` impide asociar el mismo request a dos reglas.
- Los cambios de tasa se encapsulan en `admin_set_commission_rate(integer, uuid)`. La RPC exige admin global+AAL2/cuenta activa/correo confirmado, toma un advisory lock, rechaza IDs de request reutilizados con contenido distinto y agrega una nueva regla inmutable efectiva a `clock_timestamp()`. No edita snapshots existentes ni permite tasas futuras ya programadas.
- `admin_finance_report` es una RPC `SECURITY DEFINER` de solo lectura y rango limitado (366 días), con `search_path=''` y EXECUTE solo a `authenticated`; autentica admin global+AAL2 en PostgreSQL. Devuelve DTO JSON con texto para montos, alias públicos, filtros acotados, resumen, páginas y agregados. Vendedores/categorías resumen únicamente transacciones internas `completed`. Los reportes no otorgan SELECT sobre tablas financieras a clientes.
- La auditoría append-only admite una tasa anterior/nueva y evento sin usuario sujeto. Los request IDs mantienen idempotencia incluso para un no-op; un cambio efectivo se registra en la bitácora y genera una regla.
- Las dos migraciones locales son `20261130024448_admin_finance_reporting_commission_management.sql` y `20261130031037_finance_completed_breakdowns.sql`. Supabase MCP las aplicó a `fqrzfulabbjvcdusrvhu` como `20261130031925` y `20261130031926`. La consulta remota de solo lectura confirma 40 migraciones por nombre, 37/37 tablas públicas con RLS, tasas iniciales 1,000 bps y cero usuarios Auth, perfiles, transacciones, pagos, reembolsos o asientos. No se ejecutaron RPC financieras ni fixtures remotos.

### Fase 13 — administración del catálogo de categorías

- `private.admin_category_change_requests` y `private.admin_category_audit_events` son tablas RLS privadas, sin grants API. La primera almacena payload normalizado/idempotencia y la segunda guarda actor, categoría, tipo de cambio y snapshots JSONB anterior/nuevo; un trigger impide UPDATE/DELETE.
- `admin_list_category_configuration()` presenta todas las categorías, incluso inactivas, y un conteo agregado de publicaciones activas, en revisión o reservadas. No expone otros campos de las publicaciones ni PII.
- `admin_create_category` y `admin_update_category` son RPC `SECURITY DEFINER` con `search_path=''`, solo ejecutables por `authenticated` y protegidas por admin global+AAL2, correo confirmado y cuenta activa. El helper vive en `private` sin EXECUTE a roles API. RLS sigue limitando la lectura directa a categorías activas y anon/authenticated no pueden mutar la tabla.
- El catálogo admite 100 categorías; no se permite borrar. La base bloquea desactivar una categoría mientras tenga publicaciones visibles o reservadas. Requests repetidos retornan el resultado guardado; payload distinto bajo el mismo UUID falla. Un no-op guarda su clave y no modifica `updated_at` ni agrega evento.
- Las migraciones locales `20261130032909`, `20261130033833`, `20261130034318` constan en Production mediante MCP como `20261130034745`, `20261130034750`, `20261130034754`. La lectura posterior confirma 43 versiones por nombre, 37/37 tablas públicas con RLS, tablas de bitácora privadas sin SELECT autenticado, RPC de edición/alta limitadas a authenticated y helper privado no ejecutable por authenticated; cero perfiles, publicaciones y transacciones remotas.

### Fase 13 — límite administrativo de fotografías (localhost y Production)

- `private.platform_listing_settings` almacena una fila singleton con máximo 1–10 y valor inicial 10. `private.platform_listing_setting_audit_events` y `private.platform_listing_setting_change_requests` tienen RLS y ningún grant directo a roles API; triggers rechazan modificaciones/borrados de historial e idempotencia.
- `admin_get_listing_image_settings()` devuelve configuración y hasta 20 eventos minimizados. `admin_set_listing_image_limit(smallint, uuid)` exige admin global activo, correo confirmado y AAL2, guarda idempotencia, crea evento solo ante cambios y rechaza payload distinto para el mismo UUID. `get_listing_image_limit()` es una proyección de un solo número para sesiones autenticadas.
- `private.lock_listing_image_limit_for_upload()` solo tiene EXECUTE para service role y usa `SECURITY DEFINER` con `search_path=''` para bloquear la fila privada de configuración. `public.register_listing_image(...)` invoca ese helper y registra la imagen dentro de la misma transacción, serializándose con cambios concurrentes. La función de registro vuelve a validar el límite vigente; una reducción conserva los metadatos existentes y no impide eliminarlos o reordenarlos.
- Migraciones forward-only `20261130043357_admin_listing_image_limit.sql` y `20261130044334_remove_unused_listing_image_limit_variables.sql`; pgTAP añade 54 aserciones. El historial MCP en Production registra ambas versiones como `20261130052254` y `20261130052258`. No se modificaron datos ni se borraron imágenes.
