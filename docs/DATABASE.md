# Base de datos

## Estado

Las migraciones fundacional, Storage y bootstrap de Auth se reconstruyeron y validaron en una pila Supabase local con PostgreSQL 17: `supabase db reset` aplicó el esquema desde cero y `supabase test db` pasó tres archivos/65 aserciones pgTAP. `supabase db lint --schema public --fail-on error` no reportó errores. No hay cambios remotos. El proyecto MCP disponible apunta al producto anterior y no es destino válido.

## Diseño por fases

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
- **Conversación:** el comprador y vendedor se validan contra la publicación; participantes autorizados se determinan en servidor y RLS. Un índice único por publicación/comprador/vendedor evita conversaciones duplicadas.
- **Transacción:** almacena buyer, seller, listing, importe, moneda, tasa de comisión y snapshot del artículo acordados. La reserva actualiza publicación y crea transacción dentro de una operación atómica. Un índice parcial impide más de una transacción abierta por publicación.
- **Pagos/finanzas:** pagos separados del estado comercial; eventos del proveedor simulado con clave única idempotente. Comisión y neto se calculan en backend usando puntos base enteros (10% = 1,000 bps) y redondeo `numeric` exacto; el snapshot no cambia cuando la regla se modifica.
- **Impacto:** factores incluyen fuente, método, alcance, vigencia e incertidumbre. Eventos elegibles se vinculan a la transacción una sola vez; reversas son eventos compensatorios, no edición destructiva del ledger.
- **Auditoría:** eventos sensibles registran actor/acción/recurso/resultado y campos minimizados; nunca documentos, secretos, mensajes completos ni datos de tarjeta.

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

### Tipos, índices y autorización

- PK/FK UUID; timestamps `timestamptz` en UTC; estados como `text` más `CHECK` para cambios evolutivos; `text` limitado en servidor y con checks de dominio cuando corresponda; dinero `bigint` en centavos o `numeric` exacto.
- Índices en FKs usadas para joins/cascadas y columnas de ownership en policies; compuestos/únicos en rutas de lectura y prevención de duplicados. Índices parciales para estados activos se agregarán solo cuando las consultas estén definidas.
- RLS se habilita en todas las tablas del esquema expuesto `public`; grants de tablas son mínimos y se diferencian de policies de filas. `auth.uid()` se envuelve en subconsulta donde aplique; policies UPDATE llevan `USING` y `WITH CHECK`.
- `src/types/database.types.ts` se genera con Supabase CLI desde el esquema PostgreSQL local y se regenera tras cambios de migración; no se infieren tipos manualmente.
- Vistas públicas usarán `security_invoker = true` en PostgreSQL 15+; documentos sensibles vivirán en bucket privado y nunca dependerán de una URL permanente.
- Cada función privilegiada se mantendrá fuera del esquema expuesto cuando sea posible, con `search_path` fijo y EXECUTE revocado a roles no requeridos. Se evitarán `SECURITY DEFINER` hasta que un caso de uso lo justifique.

### Buckets previstos

Estado local probado: `avatars` es público para lectura; solo el propietario administra objetos bajo su carpeta UID. `listing-images` permanece privado y el propietario administra sus archivos de staging hasta que la fase de publicaciones determine su visibilidad. `identity-documents` es privado; el usuario solo puede insertar y leer objetos propios. No se otorga acceso administrativo directo a esa tabla: Fase 06 debe entregar documentos desde servidor tras comprobar permiso y registrar auditoría. Límites locales: 2 MiB para avatar, 8 MiB para imagen de publicación y 5 MiB para identificación; tipos MIME restringidos a JPEG/PNG/WebP para imágenes y JPEG/PNG para identificación. `dispute-evidence` se añadirá con disputas. La metadata de publicación y verificación será autoritativa; los binarios no se copian a PostgreSQL.

Auditoría Fase 06: las policies actuales de `identity-documents` permiten al dueño `SELECT`/`INSERT` solo bajo su carpeta UID; no hay `UPDATE`/`DELETE` ni excepción administrativa. Los límites MIME/tamaño de Storage aplican a la metadata y no acreditan el contenido real del binario. Aún no existe modelo de solicitud/revisión/auditoría. No cambiar estas policies hasta definir la entrega administrativa temporal y probada; no usar archivos reales.

### Propuesta de modelo para Fase 06 (no implementada)

- `verification_requests`: cada intento y su estado; UUID, `user_id`, timestamps, estado controlado por RPC de servidor y un índice parcial que impida más de una solicitud abierta por usuario. No guardar CURP, domicilio, número de credencial ni datos extraídos.
- `verification_documents`: metadata mínima ligada a solicitud, object key aleatoria sin filename original, tipo permitido, tamaño y fecha de expiración. El binario se conserva solo en `identity-documents` privado.
- `verification_reviews`: historial append-only con revisor, decisión, código de motivo y fecha. Restricción `reviewer_id <> user_id`; una modificación posterior será un nuevo evento, nunca una edición de la decisión anterior.
- `verification_document_access_logs`: actor, solicitud/documento, propósito codificado, resultado, fecha y duración de URL. Sin URL, bytes, secreto ni imagen en el log.
- La fila pertenece al usuario; revisión y firma pasan por un handler servidor que verifica rol `admin` desde `user_roles` y AAL2 en la sesión. No se otorga una policy Storage directa al administrador. El handler registra el intento, genera una URL firmada de hasta 60 segundos usando cliente privilegiado exclusivamente servidor, agrega un evento de resultado y solo entonces devuelve la URL. Si cualquier auditoría falla, no entrega la URL.
- El upload debe validar tamaño y firma binaria JPEG/PNG, reescribir la imagen para quitar metadata y generar un object key UUID; el MIME declarado por Storage no es validación de contenido. Pruebas solo con un fixture con marca visible `FICTICIO`.
- El modo de verificación demo quedará bloqueado en producción. Retención técnica propuesta para la demostración: eliminar binarios al cerrar la revisión o en un máximo de 24 horas; conservar el resultado mínimo/auditoría 90 días desde cierre y después borrar o anonimizar. La aplicación debe tener un mecanismo de purga verificable antes de marcar ese criterio como cumplido. Son valores técnicos académicos, no una política legal aprobada.

La propuesta queda sujeta a validación local, pruebas pgTAP/HTTP y comprobación de la ruta de eliminación. No habilita carga ni revisión todavía.

### DDL fundacional en borrador

La primera migración incorpora `profiles`, `user_roles`, `user_preferences`, `user_consents` y `categories`; crea checks e índices de dominio, un trigger de `updated_at`, grants por operación y RLS. Incluye las 13 categorías iniciales como catálogo de producto, no como datos de demostración. No confía en metadata editable del usuario y no incluye datos privados de identidad, publicaciones, pagos o archivos. El tercer archivo, `20261128234302_auth_profiles_and_consents.sql`, añade el trigger `private.handle_auth_user_created()` que crea perfil, rol base `user`, preferencias y dos consentimientos versionados al alta Auth. Valida `username`/`displayName` y exige las versiones actuales de los borradores; ignora cualquier rol que envíe el cliente. La función usa `search_path` vacío y revoca ejecución directa a roles de API.

Perfiles contienen únicamente nombre visible, username, biografía, clave de objeto de avatar y municipio aproximado; no guardan correo, dirección exacta, insignias ni contadores editables. Consentimientos son append-only: el cliente solo puede leer los propios y el servidor de confianza será el único escritor; `accepted_at` usa el reloj de PostgreSQL. Preferencias solo son visibles para su propietario. Las categorías activas son legibles públicamente; no hay permisos de escritura para clientes.

Las tres migraciones de esquema/Auth/Storage quedan **VERIFICADAS en la pila local**. Las suites `marketplace_foundation.test.sql`, `storage_foundation.test.sql` y `auth_bootstrap.test.sql` pasaron 65 aserciones en total. Un smoke HTTP Storage anterior verificó objetos sintéticos, URL firmada propia y denegaciones entre dos cuentas. `auth_bootstrap.test.sql` prueba campos de perfil, rol base, metadata adversaria, consentimientos y atomicidad. Los tipos TypeScript se generaron desde el mismo esquema. `db lint` del esquema `public` no encontró errores. El análisis de `storage` reportó patrones dinámicos en funciones de Supabase, fuera de estas migraciones.

## Migraciones

El proyecto usará migraciones imperativas versionadas creadas por la CLI con nombres descriptivos; el árbol `supabase/schemas/` no está configurado. Cada cambio será reproducible desde un entorno limpio y no se editarán migraciones ya aplicadas. Las 26 migraciones históricas se conservan fuera de la ruta activa en archive/real-estate/supabase/migrations y no se deben ejecutar para crear el esquema nuevo.

La pila local se ejecuta con Supabase CLI 3.4.0 temporal vía `pnpm dlx` y Podman rootless. En esta máquina se excluyen `logflare,vector`; Postgres y los servicios de prueba quedaron saludables. La última reconstrucción local pasó las 65 aserciones pgTAP. La migración Auth solo se aplicó a la base local; ninguna migración nueva se aplicó remotamente. El MCP actual apunta a otro producto y no puede crear proyectos.

## Referencias de implementación

- [Flujo local de Supabase CLI](https://supabase.com/docs/guides/local-development/cli-workflows)
- [Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [Control de acceso de Storage](https://supabase.com/docs/guides/storage/security/access-control)

## Bloqueo externo

Antes de crear esquema remoto, el propietario debe proporcionar un project_ref de un proyecto Supabase nuevo y aislado. No conectar Development, Preview y Production a la misma base con escritura.
