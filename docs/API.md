# API

## Estado

No hay endpoints REST propios para negocio. La autenticación se realiza mediante Server Actions tipadas en `src/features/auth/actions.ts`; el Route Handler de autenticación es `GET /auth/callback`, que intercambia el código PKCE por sesión en servidor y acepta solo una ruta interna segura como destino. Mensajería usa RPC/RLS local, un DAL `server-only` y Server Actions; la lectura de mensajes en navegador y Postgres Changes pasan por RLS.

Las acciones de autenticación validan entradas con Zod, obtienen CAPTCHA de Supabase Auth mediante el cliente SSR y no guardan el token. Signup exige la versión vigente de términos y privacidad, valida la confirmación de contraseña sin enviarla a Auth y devuelve mensajes que no enumeran cuentas. El trigger de Auth crea los registros base de manera atómica. Las acciones privadas verifican la sesión en servidor; RLS es una barrera adicional. Fase 10 crea las reservas en `pending_payment`; Fase 11 integra el flujo financiero exclusivamente simulado en el hilo de conversación.

## Fase 13 — Acceso administrativo granular

- `get_my_admin_access` devuelve a la sesión autenticada su rol global y solo sus alcances activos, sin aceptar un UUID de usuario. Server Components consultan ese contrato mediante el DAL server-only.
- `/admin/permisos` usa `admin_list_permission_assignments` para listar candidatos/personal y `admin_set_user_permission` para asignar o retirar `accounts`, `verification` o `moderation`. El RPC exige admin global, cuenta activa, correo confirmado, AAL2, actor distinto del objetivo y motivo catalogado. Cada cambio escribe auditoría append-only.
- Las acciones de cuentas, verificación y moderación son Server Actions; cada una valida su formulario con Zod y vuelve a comprobar sesión/alcance en la capa de aplicación, mientras RLS/RPC/Storage repiten el control en PostgreSQL.
- No se expone REST propio para conceder privilegios. Soporte y finanzas no son alcances implementados. Production recibió las dos migraciones por `db push`; no se ejecutaron acciones API remotas ni se desplegó la app.

## Fase 13 — catálogo de factores ambientales

- `/admin/sostenibilidad` consulta `admin_list_environmental_factor_catalog` desde un repositorio `server-only`. Las Server Actions `submitEnvironmentalFactorAction` y `reviewEnvironmentalFactorAction` validan entradas con Zod y vuelven a comprobar sesión, admin global y AAL2.
- Los datos se escriben exclusivamente con `admin_submit_environmental_factor` y `admin_review_environmental_factor`. PostgreSQL vuelve a validar correo confirmado, cuenta activa, MFA, fuente HTTPS, versión e idempotencia; la persona autora no puede revisar su propuesta.
- No existe endpoint REST público para factores. El catálogo puede guardar fuentes y decisiones auditadas, pero no hay factores aprobados precargados ni API de estimaciones científicas. F14 añadió `get_circular_impact_summary()` para conteos públicos de transacciones internas completadas, reutilizados/restaurados y agrupaciones por categoría/mes UTC; no devuelve datos personales ni atribuye ahorros sin fuente.
- `get_my_circular_impact_summary()` no acepta ID de usuario y exige sesión; devuelve compras, ventas y circularidad por participación de la cuenta. Las páginas `/impacto` y `/cuenta/impacto` validan la respuesta con Zod y muestran estado no disponible ante error.

## Fase 15 — Exportación inicial de datos propios

- `GET /api/cuenta/datos` requiere una sesión validada con `auth.getUser()` y devuelve JSON como descarga. Las consultas filtran por ID de cuenta y respetan RLS; no hay Service Role. Respuestas 401/503 y descarga usan `Cache-Control: private, no-store`.
- El archivo contiene las secciones principales documentadas en `docs/PRIVACY.md`; no contiene binarios ni credenciales. Un límite de 5,000 filas por sección evita exportaciones parciales silenciosas: ante exceso la ruta responde 503 y requiere atención manual. Reseñas propias se obtienen mediante `get_my_reviews_for_export` sin conceder SELECT directo a clientes. Verificado en local con dos cuentas ficticias: 401 sin sesión y 200 solo con datos propios; Auth Production no probado.

## Fase 15 — Solicitudes y cierre de cuenta

- `request_account_deletion`, `cancel_account_deletion_request` y `get_my_account_deletion_request` usan `auth.uid()`; las tablas privadas no tienen grants API. `begin_my_account_closure('CERRAR')` exige una solicitud pendiente y la confirmación literal, bloquea operaciones abiertas y pone la cuenta en `closed` antes de limpiar datos.
- `service_get_account_closure_assets`, `service_mark_account_closure_assets_deleted` y `service_complete_account_closure` solo son ejecutables con `service_role`. El servicio `server-only` borra objetos permitidos, aplica Auth Admin soft-delete y completa la solicitud; un fallo conserva `processing` para reintento. No exponer estas RPC en el navegador ni ejecutar contra cuentas reales sin el flujo de autorización de producto.
- `admin_list_account_deletion_requests(p_limit, p_offset)` requiere permiso de cuentas y AAL2; devuelve solo nombre/username público, fecha y estado (`pending`/`processing`). `admin_get_account_closure_subject` valida AAL2, permiso y evita autorrevisión para reintento administrativo.
- Se conserva historial transaccional/auditoría; por diseño Auth usa soft-delete irreversible, no borrado físico. PgTAP local focal: `account_closure.test.sql`, 20 aserciones. No se probaron llamadas reales a Storage/Auth Admin ni se procesaron solicitudes remotas.

## Fase 16 — Resumen administrativo por categoría

- `admin_dashboard_summary(p_days)` devuelve ventas internas completadas e importe bruto por categoría para ventanas de 7, 30 o 90 días. Las categorías vienen del snapshot de cada venta; cierres externos no entran. También incluye totales del periodo para conciliarlos con las filas agregadas. El agregado exige admin activo con AAL2 y correo confirmado y no entrega IDs ni PII. Volumen bruto no equivale a comisión o ingreso de Paradise.
- `service_record_listing_detail_view(p_listing_id)` solo se ejecuta con `service_role`; incrementa un contador por artículo y hora UTC si la publicación sigue activa. La página pública llama esta RPC desde el servidor, excepto al vendedor propio. No guarda cookies, IP, usuario, agente ni un evento individual.
- `admin_listing_conversion_summary(p_days)` exige administrador global activo, correo confirmado y AAL2; devuelve solicitudes de detalle agrupadas, ventas internas completadas y cociente truncado hacia abajo a puntos base enteros. Las solicitudes incluyen recargas/bots y no representan personas únicas; el panel las etiqueta como `solicitudes de detalle`. El denominador es cero => cociente `null`/“No disponible”.

## Fase 14 — Peso declarado de artículos circulados

- `get_circular_impact_summary()` y `get_my_circular_impact_summary()` añaden `reportedWeightItems` y `reportedWeightGrams` (cadena decimal o `null` cuando nadie declaró peso). Solo consideran transacciones internas completadas y su snapshot inmutable; cierres externos y ventas no completadas quedan fuera. El peso es aproximado y declarado por el vendedor, no una estimación de residuos o emisiones evitadas.

- `get_my_dispute_notifications()`, `get_my_unread_dispute_notification_count()` y `mark_my_dispute_notification_read(id)` exponen solo avisos del destinatario autenticado. Los avisos guardan códigos y artículo; no duplican descripciones privadas del caso. La apertura avisa a la otra parte; la resolución avisa a ambas.

## Fase 15 — Disputas transaccionales

- `open_transaction_dispute(transaction_id, reason_code, details)` exige que la sesión sea comprador o vendedor de una transacción interna en estado `paid`, `awaiting_delivery`, `delivered` o `completed`. Bloquea la fila comercial para evitar casos abiertos duplicados y devuelve el caso existente ante reintento. No cambia estado de transacción, pago o comisión.
- `get_my_transaction_disputes()` devuelve como máximo 50 casos de operaciones donde la sesión es comprador o vendedor, con detalle del caso y su resolución. Las tablas de disputas y eventos son privadas con RLS y sin grants de acceso directo a clientes. `/cuenta/disputas` usa Server Action y validación Zod. `admin_list_transaction_disputes` y `admin_resolve_transaction_dispute` exigen alcance moderation+AAL2, excluyen participantes, limitan la página y registran un evento de cierre; la resolución no modifica estado comercial, pago ni comisión. La página `/admin/disputas` permite revisión básica. No hay carga de evidencia ni reembolso automático.

## Fase 06 — Verificación de identidad

- `POST /api/verificaciones/documento`: demo local; requiere sesión/correo confirmado, loopback y el fixture PNG por checksum exacto. Reescribe a JPEG y usa Storage privado.
- `POST /api/verificaciones/identidad`: Production; requiere sesión, correo confirmado, un archivo de imagen hasta 4 MiB, nombre, fecha de nacimiento, domicilio y consentimiento electrónico. Sharp permite JPEG/PNG/WebP, limita dimensiones, elimina metadatos y vuelve a codificar como JPEG. Storage se escribe solo desde el Route Handler server-only. La RPC `submit_real_identity_verification` valida sesión, cuenta activa, límites, path y objeto, y guarda los campos en esquema privado.
- `GET /api/admin/verificaciones/{requestId}/documento`: comprueba permiso `verification` y MFA AAL2 en servidor; solo sirve solicitudes pendientes. Registra intento/resultado y responde JPEG con `private, no-store`, `nosniff` y CSP `sandbox`. Si la auditoría falla, no entrega bytes.
- `read_identity_verification_details(request_id)`: llamada SSR autenticada, exige alcance `verification`+AAL2, excluye auto-revisión y casos cerrados, y registra cada lectura sin copiar los campos al evento.
- Acción `reviewIdentityVerificationAction`: valida decisión/motivo contra enums y vuelve a comprobar admin+AAL2. Para solicitud real, programa retención de 24 horas y el Cron horario realiza la eliminación posterior; para la demo local conserva su borrado inmediato.
- `GET /api/internal/purge-verifications`: invocado cada hora por `pg_cron` + `pg_net` en Supabase Production y autenticado con `Authorization: Bearer $CRON_SECRET` leído desde Supabase Vault. Purga objetos vencidos, los campos privados y metadata/eventos tras 90 días.
- Verificación de este bloque: lint, typecheck, build, migración incremental Production y comprobación read-after-write de esquema, bucket privado y cero solicitudes/documentos. No se cargaron archivos de prueba ni documentos reales en Production; no se verificó el flujo con una sesión de usuario real.

## Fase 07 — Publicaciones (verificada en local)

No se expone API REST para publicaciones. `createListingAction`, `updateListingAction` y `transitionListingAction` son Server Actions del módulo `src/features/listings`. Zod valida campos y precios antes de consultar la base. Cada acción vuelve a verificar la sesión en servidor; Postgres/RLS valida propietario, estado y categoría. La edición no recibe campos de propietario ni de estado comercial. La RPC `transition_listing` aplica transiciones autorizadas; publicar en revisión exige correo confirmado, identidad aprobada y cuenta activa, y la moderación requiere admin+AAL2 y distinto autor.

Las rutas `/cuenta/publicaciones` y `/cuenta/publicaciones/{listingId}/editar` permiten crear borradores, editarlos, duplicarlos, enviarlos a revisión, pausarlos, archivarlos y gestionar sus fotos. `duplicateListingAction` verifica sesión, propietario y categoría activa; copia los campos comerciales en un nuevo borrador y pide volver a cargar las fotos. La vista previa es privada del dueño y el historial de precios deriva de filas de base de datos. Enviar a revisión exige aceptar la versión vigente de `/politica-de-publicaciones`; una RPC server-only registra esa aceptación y el trigger SQL la exige antes de la transición. `POST`, `PATCH` y `DELETE /api/cuenta/publicaciones/{listingId}/imagenes` admiten una foto por petición y aplican el límite administrativo vigente (1–10). El Route Handler consulta el límite antes de decodificar; la RPC `register_listing_image` lo vuelve a validar bajo bloqueo de PostgreSQL para evitar cargas que compitan con un cambio de configuración. Los handlers validan origen, sesión, propietario y estado. El endpoint consume como máximo 4 MiB + 64 KiB de multipart, decodifica JPEG/PNG/WebP con Sharp y almacena WebP saneado. No se habilita escritura directa al bucket.

`moderateListingAction` acepta solo `approve` o `reject` y motivos permitidos; verifica sesión admin+AAL2 y delega la transición en la RPC. `/admin/publicaciones` consulta vía repositorio server-only y emite URL firmada de cinco minutos solo para foto pendiente.

Las denuncias se envían mediante la Server Action `createListingReportAction` desde `/publicaciones/{listingId}/denunciar`. Zod valida UUID, motivo y detalles; `submit_listing_report` vuelve a verificar la sesión, la cuenta activa, que la publicación siga activa y que el reportante no sea su vendedor. Un índice único impide dos reportes abiertos de la misma persona sobre el mismo artículo. El vendedor no puede leer el reporte ni su contenido.

`/cuenta/reportes` usa RLS para mostrar solo los casos propios. `/admin/reportes` requiere admin+AAL2; la cola omite publicaciones propias del administrador, limita sus fotos a objetos vinculados a un reporte abierto y usa enlaces firmados breves. `reviewListingReportAction` valida una resolución permitida y llama `review_listing_report`, que bloquea el reporte/publicación y guarda el evento append-only. Una infracción confirmada retira la publicación; también se puede cerrar el reporte por falta de infracción o porque el artículo ya no está disponible. El resultado se verificó solo en Supabase local.

Validación local: pgTAP cubre RLS, ownership, elegibilidad, aceptación versionada, historial, RPC de imágenes y acceso a Storage; Vitest cubre esquemas/sanitización. Playwright probó alta y duplicación de borrador, preview privado, precio inicial/cambio, aceptación y registro de política, upload con MIME declarado falso, signed preview admin, reorder, borrado, IDOR, moderación y denuncias. El resultado no valida servicios remotos.

## Fase 08 — Catálogo y favoritos (verificados localmente)

- `GET /publicaciones`: Server Component que valida búsqueda, categoría, rango MXN, condición, circularidad, identidad verificada, municipio/estado, orden y página. PostgREST recibe filtros tipados y una consulta PostgreSQL de texto completo en español; la paginación usa 24 filas.
- El mismo catálogo acepta `from`/`to` como fechas ISO de publicación. Los límites son fechas calendario en la zona de plataforma (`America/Mexico_City`), convertidas en el servidor a UTC; `from` es inclusiva y `to` incluye el día completo mediante un límite exclusivo al inicio del día siguiente. El filtro conserva el índice parcial del feed activo.
- `GET /publicaciones/{listingId}`: ficha resuelta solo desde la vista de publicaciones activas con categoría vigente. Publica municipio/estado como zona aproximada y no incluye correo, ID de vendedor, coordenadas ni datos de identidad. El enlace de denuncia usa el flujo de Fase 07.
- El repositorio server-only consulta `marketplace_listings` con `security_invoker`, por lo que las policies RLS subyacentes siguen vigentes. Fotos privadas reciben URLs firmadas por cinco minutos; no se hace público el bucket.
- `addFavoriteAction` y `removeFavoriteAction` reciben UUID y ruta interna en FormData, validan la sesión en servidor y escriben con el cliente SSR. La tabla/RLS acepta solo filas de la cuenta actual y publicaciones activas ajenas; agregar es idempotente y quitar no falla si la fila ya no existe. La ruta de retorno permite únicamente catálogo, ficha y `/cuenta/favoritos`, sin open redirect.
- `/cuenta/favoritos` es privada y `noindex`. El repositorio consulta solo filas propias, pagina de 24 en 24 y resuelve los artículos activos en lote sobre la vista pública; los que dejaron de estar disponibles se muestran como entrada genérica removible sin conservar título/precio snapshot.
- `searchNearbyAction` valida con Zod la coordenada, el radio permitido y los filtros existentes. Redondea la ubicación del visitante en servidor y llama `search_marketplace_nearby`; devuelve DTO público, distancia entera aproximada y conteo. La coordenada del visitante solo llega al servidor en el request de Server Action, no va en URL ni se persiste.
- `saveListingApproximateLocationAction` y `clearListingApproximateLocationAction` requieren sesión SSR y delegan propiedad/estado al RPC SQL; solo permiten cambiar la zona redondeada de una publicación propia activa. Al salir de `active`, el trigger elimina el dato.
- No hay endpoints REST de negocio ni resultados simulados. Mensajería está habilitada localmente para cuentas elegibles. La base de ofertas/reservas existe y está probada en Supabase local; DAL, acciones y experiencia de compra siguen pendientes. La geolocalización y búsqueda cercana también se verificaron solo con Supabase local y coordenadas sintéticas; las integraciones de Vercel siguen pendientes.
- E2E local verificó catálogo vacío, búsqueda/filtros, ficha anónima, imagen firmada, badge, denuncia y el ciclo autenticado guardar/listar/quitar. pgTAP valida aislamiento RLS, grants mínimos, bloqueo de autopreferencia y artículos no activos. Esto no valida servicios remotos.

## Fase 09 — Mensajería (base e interfaz principal verificadas localmente)

- `start_listing_conversation(p_listing_id, p_body, p_client_message_id)` crea conversación, participantes y mensaje inicial en una RPC transaccional. Exige comprador y vendedor activos, email confirmado, verificación aprobada, publicación activa ajena y bloqueo ausente. UUID idempotente de remitente evita duplicación.
- `send_conversation_message(p_conversation_id, p_body, p_client_message_id)` permite envío por participante elegible, valida texto de hasta 2,000 caracteres, bloqueos y cupo de 20 por usuario/ventana fija de 60 segundos. El resultado expone `rate_limited`; no se devuelve el cuerpo vía RPC.
- `mark_conversation_read`, `set_conversation_archived`, `set_conversation_blocked` y `report_conversation_user` vuelven a verificar membership. Reportes guardan un código/detalle limitado y una referencia opcional a mensaje; no duplican el body. Admin no tiene policy general para conversaciones, mensajes ni reportes.
- `list_my_conversations(p_limit)` es una RPC `SECURITY INVOKER` de lectura que aplica RLS y devuelve una fila por conversación propia, con datos públicos mínimos del otro participante, preview de máximo 160 caracteres, cursor no leído y archivo privado; limita página a 1–100.
- Postgres Changes está configurado en el esquema local para `public.messages` y topic privado `conversation:<uuid>`; no hay escritura cliente en `realtime.messages`. El cliente browser se suscribe al hilo abierto, sincroniza una página bajo RLS tras unirse y limpia el canal al salir/sign-out.
- La interfaz usa `/cuenta/mensajes` y `/cuenta/mensajes/[conversationId]`; iniciar desde una ficha activa conserva una sola conversación por artículo/comprador. Las Server Actions vuelven a autenticar y solo envían comandos a las RPC; el cliente no puede INSERT/UPDATE/DELETE mensajes.
- El navegador escucha INSERT de `public.messages` en canal privado, sincroniza SELECT bajo RLS al suscribirse y limpia su canal al desmontar o cerrar sesión. La entrega fue observada en un E2E local con dos sesiones; un tercer usuario recibe 404 al consultar el hilo.
- Un trigger transaccional genera un aviso `message_received` al destinatario sin copiar el cuerpo. `list_my_notifications` entrega la bandeja con RLS; `mark_notifications_read` acepta hasta 100 UUID, ignora IDs ajenos y no permite escritura directa. `/cuenta/notificaciones` se actualiza por el topic privado `notifications:<userId>` y RLS del registro.
- El E2E focal local observó el aviso inicial, el cambio a leído, un aviso nuevo que llegó en tiempo real y acceso denegado al tercero. La regresión E2E completa posterior a notificaciones pasó 7 pruebas y omitió 1 escenario CAPTCHA intencional.
- Migraciones: `20261129171434_circular_messaging.sql`, `20261129182702_circular_messaging_rpc_fix.sql`, `20261129184007_circular_messaging_inbox.sql` y `20261129191502_circular_message_notifications.sql`. `supabase test db`: PASS 11 archivos/423 checks en Postgres 17.12 local. `db lint public --fail-on error`: cero errores y tres avisos `extra` previos en RPCs de imágenes; sin cambios remotos.

## Convenciones

- Validar request y respuesta con esquemas tipados.
- Validar identidad, permisos y propiedad en el servidor.
- Usar errores seguros que no revelen secretos, existencia de cuentas ni datos ajenos.
- Limitar tamaño y frecuencia de solicitudes sensibles.
- Aplicar idempotencia a acciones financieras y transaccionales.
- No devolver documentos privados, coordenadas exactas o datos de otros participantes sin autorización.
- Probar cada handler con casos válidos, inválidos y no autorizados.

Los contratos y métodos disponibles se actualizarán cuando se implemente cada fase.

### Fase 10 — ofertas, reservas y transacciones (implementadas hasta pre-pago)

- `create_listing_offer(p_conversation_id, p_amount_mxn_minor, p_client_request_id, p_parent_offer_id)` crea una propuesta o contraoferta, valida participantes y devuelve el mismo resultado ante una repetición idempotente. Los importes son centavos enteros; caduca a las 24 horas.
- `respond_to_listing_offer(p_offer_id, p_action)` admite `accept`, `reject` o `withdraw` según el rol de la persona en esa oferta. `accept` crea snapshot, transacción `pending_payment`, reserva de publicación e historial en una única operación; rechaza otras ofertas pendientes del artículo con `listing_unavailable`.
- `cancel_market_transaction(p_transaction_id)` solo cancela `pending_payment` y repone el artículo en estado elegible; devuelve `active` o `paused` según la elegibilidad actual del vendedor.
- `close_listing_externally(p_listing_id, p_reported_amount_mxn_minor, p_client_request_id)` permite al vendedor declarar un cierre fuera de Paradise, marcado `externally_closed`, sin comprador de Paradise, pago ni comisión; también concluye ofertas pendientes del artículo. No se cuenta como ingreso, comisión cobrada ni venta pagada.
- Las RPC de escritura son `SECURITY DEFINER` para mantener atómicas las mutaciones que el cliente no puede hacer directamente; restringen EXECUTE a `authenticated`, fijan `search_path=''`, derivan identidad de `auth.uid()` y comprueban participantes, elegibilidad y estado. `anon` y `service_role` no tienen EXECUTE.
- DAL `server-only`, Server Actions Zod y formularios están en `src/features/offers`; se integran en el hilo de mensajes y la gestión de publicaciones. El aviso de éxito solo dice que la oferta quedó registrada; notificaciones in-app para ofertas aún no existen.
- Cinco migraciones F10, de `20261129204410` a `20261129215615`, están aplicadas en localhost y en `fqrzfulabbjvcdusrvhu`. pgTAP local: 12 archivos/497 checks PASS. E2E local: carrera de aceptación con dos sesiones, rechazo de duplicidad, cancelación y cierre externo. Suite completa: 8 PASS/1 SKIP intencional.
- El pago simulado, los reembolsos, la entrega y la finalización ya están conectados en Fase 11. No hay pagos reales.

### Fase 11 — pagos simulados y comisiones (esquema remoto; aplicación probada localmente)

- `simulatePaymentAction` valida con Zod transaction UUID, clave idempotente y uno de cinco escenarios académicos. Obtiene la sesión con `auth.getUser()`, lee la transacción mediante RLS, exige que sea comprador y llama `process_simulated_payment` con el cliente `server-only` service role. La identidad nunca llega desde FormData; la base vuelve a comprobar comprador, verificación/cuenta, estado y límite de intentos, y calcula el dinero con el snapshot.
- Un intento pendiente conserva su `client_request_id` para resolver el mismo intento; uno rechazado/cancelado permite reintentar con una clave nueva. La UI etiqueta todos los resultados como simulados y no solicita credenciales de pago.
- `refundSimulatedPaymentAction` vuelve a comprobar que sea comprador y que la transacción siga en `awaiting_delivery`; el RPC server-only registra reembolso y asientos compensatorios. `markTransactionDeliveredAction` llama la RPC autenticada exclusiva del vendedor; `completeMarketTransactionAction` llama la RPC autenticada exclusiva del comprador.
- `getConversationCommerce` consulta en lote transacciones, intentos y snapshots de comisión, sin N+1. Expone la clave idempotente pendiente solo al comprador y entrega DTOs mínimos con roles booleans; RLS continúa siendo la barrera de base.
- Grants remotos verificados por SQL read-only: `process_simulated_payment`/`refund_simulated_payment` son ejecutables únicamente por `service_role`; marcar entrega/completar solo por `authenticated`; `anon` no ejecuta ninguna. Todas usan `search_path` vacío.
- E2E local pasó pendiente→éxito con la misma clave, confirma entrega desde vendedor, completa desde comprador y reembolsa otro pedido antes de entrega; el artículo vuelve a `active`. pgTAP local cubre cinco escenarios, reintentos, duplicados, comisión exacta, ledger y permisos. La ejecución se limitó a loopback y cuentas ficticias.

### Fase 12 — opiniones verificadas y reportes

- `submit_transaction_review(p_transaction_id, p_rating, p_comment)` toma identidad de `auth.uid()`, valida rol participante, transacción interna completada y plazo de 14 días; crea una sola opinión inmutable y devuelve únicamente el resultado de publicación y el alias público de la persona reseñada.
- `get_conversation_review_state(p_conversation_id)` devuelve una fila por transacción elegible de esa conversación para el usuario autenticado, con su propia opinión y una opinión recibida solo si ya está publicada. La acción server-only comprueba la sesión y el ID esperado antes de aceptar el DTO.
- `respond_to_transaction_review(p_review_id, p_response)` crea una respuesta pública única, solo por el sujeto de una opinión visible. `report_transaction_review(p_review_id, p_reason_code, p_details)` crea un reporte privado con motivo controlado, texto acotado y límites por cuenta.
- `moderate_transaction_review_report(p_report_id, p_resolution_code)` requiere admin, AAL2, cuenta activa y ausencia de conflicto. Cada decisión cambia el estado del reporte y, si corresponde, oculta la opinión y añade un evento de auditoría en la misma transacción.
- Las acciones se implementan en `src/features/reviews/actions.ts` con validación Zod; el DAL es `server-only`. No se acepta del navegador el autor, rol, sujeto, permiso o estado de publicación.
- `/cuenta/mensajes/{conversationId}` presenta el formulario posterior a compra completada; `/perfil/{username}` presenta promedios de comprador/vendedor, opiniones verificadas, reportes y respuesta del sujeto; `/admin/resenas` presenta la cola accesible con MFA AAL2.
- `/cuenta/operaciones` consulta por separado compras y ventas del usuario bajo RLS y presenta el snapshot, monto, fecha, estado y enlace a conversación. El perfil añade conteos públicos de operaciones internas completadas, agregados por rol sin identificadores.
- PgTAP local pasó 14 archivos/642 aserciones; Vitest 19 archivos/82 pruebas; E2E focal 1/1 recorre pago, compra completada, opinión oculta, doble publicación, promedio, respuesta e historial privado de ambas partes. MCP aplicó las cuatro migraciones de esquema a Production y verificó grants/RLS; no se ejecutaron llamadas de negocio remotas ni se desplegó la interfaz.

### Fase 13 — dashboard administrativo agregado

- `/admin` usa `getAdminDashboardSummary` desde un módulo `server-only`, valida el JSONB de la RPC con Zod y acepta periodos cerrados de 7, 30 o 90 días. Una respuesta inválida o un error produce un estado genérico sin datos parciales.
- `public.admin_dashboard_summary(p_days smallint)` devuelve conteos de usuarios/publicaciones/reportes, ventas internas finalizadas, cierres externos separados, importes MXN en unidad menor como texto, finanzas del simulador y una serie diaria UTC. La conversión no medida se devuelve como no disponible.
- La función exige admin, email confirmado, MFA AAL2 y cuenta activa en la base. Solo `authenticated` puede ejecutarla; no se da acceso de lectura general a las tablas de transacciones o pagos. El DTO no incluye IDs, correos ni perfiles.
- `20261130003543_admin_dashboard_summary.sql` se aplicó localmente y al proyecto Paradise Production. MCP asignó versión remota `20261130005852`; revisar historial MCP antes de futuras migraciones CLI.

### Fase 13 — directorio de cuentas y auditoría

- `admin_list_accounts(p_query?: text, p_status?: text, p_limit?: smallint, p_offset?: integer)` devuelve `{ total, limit, offset, items }`. Incluye UUID para acciones server-side, username/nombre público, estado de cuenta, booleano de confirmación, última verificación, rol admin y fecha de registro. No devuelve email, municipio, documento, dirección ni metadata Auth. Busca literalmente por prefijo de username/display name; limita page size a 50 y offset a 5000.
- `admin_set_account_status(p_subject_user_id: uuid, p_new_status: text, p_reason_code: text)` solo admite `active`, `suspended` o `restricted` y motivos catalogados. Deriva actor de `auth.uid()`, bloquea auto-cambio, cuentas objetivo admin y cuentas cerradas. Es atómica; crea evento solo al cambiar efectivamente el estado. Reactivación requiere `user_request`, `appeal_approved` o `compliance_review`.
- `admin_recent_audit_events(p_limit?: smallint, p_offset?: integer)` sirve hasta 100 eventos por página (la UI muestra 50). La tabla subyacente vive en `private` sin SELECT API.
- Las tres RPC fijan `search_path=''`, tienen EXECUTE solo para `authenticated` y vuelven a exigir admin, correo confirmado, cuenta activa y AAL2; `anon` y `service_role` no ejecutan.
- Bitácora: UUIDs pseudónimos de actor/objetivo, código/resultado, estados anterior/nuevo, motivo controlado y timestamp. Sin texto libre, correo, documento, mensajes ni IP. Los eventos permanecen append-only tras borrar el perfil.
- `20261130010911_admin_audit_account_controls.sql` fue aplicada localmente y a Production. La lista MCP la registra como `20261130012822`; verificación remota read-only confirmó cero perfiles y eventos, y sin grants de lectura o mutación directos.

### Fase 13 — finanzas administrativas y comisiones

- `admin_finance_report(p_from_utc, p_to_exclusive_utc, p_status?, p_channel?, p_category_id?, p_query?, p_limit?, p_offset?)` devuelve un DTO JSON minimizado con resumen, máximo 25 filas por página en UI, cortes por ventas internas completadas, categorías activas y las 25 tasas más recientes. Acepta rangos máximos de 366 días, límite SQL hasta 5,000, búsqueda acotada y filtros validados. Montos se serializan como cadenas de unidades menores; nombres de usuario sí, emails/IDs de perfil no.
- Solo `authenticated` recibe EXECUTE y la propia RPC exige admin global, cuenta activa, correo confirmado y AAL2. No existen grants de lectura a tablas de transacciones, pagos, comisiones, tasas o ledger. Cierres externos quedan separados; el indicador de cobro real es siempre `false`.
- `admin_set_commission_rate(p_rate_bps, p_client_request_id)` admite 0–10,000 bps. Crea una regla nueva a la hora efectiva de PostgreSQL, preserva snapshots históricos y escribe auditoría append-only. UUID reutilizado con la misma operación devuelve el resultado original; reutilizado con distinta tasa falla. No-op no agrega versión de tasa.
- `GET /api/admin/finanzas/export` reutiliza el parser y DAL del reporte, requiere admin+AAL2, no almacena en caché y responde CSV para máximo 5,000 operaciones. Un excedente devuelve 413; los valores de texto se entrecomillan y neutralizan frente a fórmulas. El contenido no incluye correos.
- Migraciones: locales `20261130024448_admin_finance_reporting_commission_management.sql` y `20261130031037_finance_completed_breakdowns.sql`; Production registra los mismos nombres como `20261130031925` y `20261130031926`. pgTAP local cubre grants, AAL, versionado/idempotencia, tasa snapshot, contabilidad simulada y filtros.

### Fase 13 — configuración de categorías

- `admin_list_category_configuration()` devuelve hasta 100 categorías con nombre, slug, descripción, orden, estado e indicador de publicaciones activas/en revisión/reservadas, además de 50 eventos de auditoría recientes. Solo `authenticated` puede ejecutar la RPC, que exige administrador global, cuenta activa, correo confirmado y AAL2.
- `admin_create_category(p_name, p_slug, p_description, p_sort_order, p_is_active, p_client_request_id)` crea una categoría con límite total de 100 y slug único. `admin_update_category(p_category_id, p_name, p_slug, p_description, p_sort_order, p_is_active, p_client_request_id)` actualiza los campos permitidos. Ambas validan autorización en PostgreSQL, fijan `search_path=''` y no admiten borrado.
- Un request UUID repetido con el mismo payload devuelve el resultado original; usarlo con otro actor o payload falla. Una desactivación se rechaza mientras existan publicaciones activas, en revisión o reservadas. Los cambios dejan snapshots append-only; un no-op se recuerda para idempotencia sin ejecutar UPDATE ni añadir evento.
- El helper nullable reside en `private` sin EXECUTE directo a roles API. Las rutas/acciones de Next usan dos RPC distintas para que los tipos generados describan con precisión los parámetros de creación y edición.
- Migraciones locales `20261130032909`, `20261130033833` y `20261130034318`; MCP registró en Production los nombres correspondientes como `20261130034745`, `20261130034750` y `20261130034754`. Verificación de grants remota por lectura; no se probaron mutaciones de categoría en Production.

### Fase 13 — identidad pública general

- `get_public_platform_identity()` no requiere sesión y devuelve únicamente `{ siteName, tagline, supportEmail }`. No incluye eventos de auditoría, actor, UUIDs ni timestamps.
- `admin_get_platform_identity()` requiere cuenta activa, correo confirmado, admin global y AAL2; devuelve los tres campos configurados, `updatedAt` y hasta 20 snapshots con username público del actor.
- `admin_set_platform_identity(p_site_name, p_tagline, p_support_email, p_client_request_id)` valida nombre/eslogan acotados y correo opcional, normaliza el email y requiere AAL2. El UUID de request no puede reutilizarse con payload/actor distinto; un no-op no actualiza timestamp ni crea evento.
- Las funciones fijan `search_path=''`. El cliente authenticated solo ejecuta las RPC guardadas; no tiene grants sobre las tablas `private`. Los archivos `20261130035622` y `20261130040218` constan en Production como `20261130041314` y `20261130041315`.

### Fase 13 — límite de fotografías

- `/admin/configuracion/publicaciones` permite a admin global+AAL2 cambiar el máximo entre 1 y 10. Server Action y esquema Zod validan el formulario; el RPC vuelve a validar actor, correo confirmado, estado de cuenta, MFA, rango e idempotencia.
- `admin_get_listing_image_settings` devuelve el límite, `updatedAt` y hasta 20 cambios con alias público; `admin_set_listing_image_limit` mantiene request UUID y auditoría privada append-only. `get_listing_image_limit` es una proyección autenticada de un solo entero.
- El Route Handler deshabilita cargas si no logra leer la configuración y compara el recuento antes de procesar la imagen. `register_listing_image` serializa el límite con los cambios de configuración antes de insertar metadata. Bajar el valor no elimina imágenes previas ni impide ordenarlas o quitarlas.
- Las migraciones `20261130043357` y `20261130044334` están registradas en Production como `20261130052254` y `20261130052258`. La E2E verifica acceso autenticado en local; mutaciones SQL y concurrencia se cubren con pgTAP, no con cuentas remotas.
