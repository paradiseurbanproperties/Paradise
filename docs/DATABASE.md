# Base de datos

Las migraciones de `supabase/migrations` definen el esquema vigente. PostgreSQL conserva el estado de producto y aplica permisos, restricciones e invariantes transaccionales.

## Dominios

- **Cuentas**: perfiles, preferencias, roles, consentimientos y controles de cuenta
- **Publicaciones**: artículos, imágenes, historial, categorías y ubicaciones aproximadas privadas
- **Comunidad**: favoritos, conversaciones, mensajes, notificaciones, reportes y reseñas
- **Operaciones**: ofertas, compras protegidas, transacciones, comisiones, reclamaciones, ledger de referencia y cartera interna
- **Administración**: permisos delegados, auditoría, verificaciones, reportes y configuración
- **Impacto**: actividad declarada y catálogo de factores, sin cálculo ambiental automático no sustentado
- **Mayoreo y donaciones**: precio preferencial por cantidad en publicaciones; perfiles institucionales revisados, solicitudes, ofrecimientos y transiciones de entrega
- **Ubicaciones aproximadas**: coordenadas con precisión de dos decimales guardadas en `private.listing_approximate_locations`; las funciones públicas solo responden para artículos activos y el mapa etiqueta puntos de referencia compartidos

Los tipos de las tablas expuestas se mantienen en `src/types/database.types.ts`. Regenera ese archivo cuando cambie el esquema y revisa el diff junto con la migración. El workflow **Database checks** usa Supabase CLI 3.4.0 para generarlos desde su base local efímera; conserva la misma versión al validar el archivo para evitar diferencias del generador.

## Acceso a datos

- Activa Row Level Security (RLS) en tablas expuestas y concede solo las operaciones necesarias.
- Usa el repositorio del módulo para consultas y RPC para transiciones atómicas.
- Las tablas del esquema `private` no deben exponerse a la API de datos.
- El cliente no establece el actor, rol, propietario, precio, comisión ni estado financiero.
- La compra directa se crea con `start_protected_listing_purchase`; las resoluciones administrativas se aplican con `admin_settle_transaction_dispute`. Las transiciones de transacciones y pagos comprueban reclamaciones abiertas en PostgreSQL.
- `private.seller_wallet_entries` acredita el neto al vendedor solo cuando una venta interna pasa a completada. Las solicitudes de retiro reservan saldo; las RPC no transfieren dinero ni aceptan datos bancarios.
- Los documentos de identidad permanecen en un bucket privado; el navegador no los lee directamente.
- Las fotos de publicación también usan almacenamiento privado y URLs temporales emitidas por servidor. Los avatares son públicos por diseño.

## Cambios de esquema

1. Revisa `supabase --help` y la guía pertinente antes de usar una opción nueva de la CLI.
2. Crea una migración descriptiva; no edites una migración aplicada.
3. Valida en una instancia local aislada con migraciones y pruebas pgTAP.
4. Revisa RLS, grants, funciones, índices, tipos generados y permisos del Storage afectado.
5. Aplica cambios remotos de forma incremental y solo después de validar el proyecto y la migración de destino.

No reinicies una base compartida ni ejecutes `DROP`, `TRUNCATE` o borrados de Auth/Storage para resolver una prueba. El workflow de CI reconstruye una instancia efímera propia; no copies ese reset a un ambiente persistente.

## Pruebas

Las pruebas SQL están en `supabase/tests`. Ejecuta `supabase test db` únicamente contra Supabase local aislado. Consulta [pruebas](TESTING.md) para preparar el entorno.
