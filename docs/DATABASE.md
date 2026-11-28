# Base de datos

## Estado

El esquema del marketplace no está implementado. No hay migraciones nuevas en supabase/migrations ni cambios remotos. La conexión MCP disponible durante la auditoría apuntaba a otro proyecto y no es destino válido para este producto.

## Diseño por fases

El esquema se definirá desde cero con UUID, claves foráneas, constraints, índices, timestamps UTC, historial auditable y transacciones atómicas donde exista riesgo de concurrencia. Los módulos se agregarán solo cuando la fase los necesite: perfiles/verificación, categorías/publicaciones, conversaciones, ofertas/transacciones, pagos simulados, reseñas y eventos de impacto.

Toda tabla expuesta tendrá RLS y policies acordes al acceso real. Funciones privilegiadas tendrán search_path fijo y grants mínimos. Los montos usarán unidades menores enteras o decimal exacto; no flotantes.

## Migraciones

Cada cambio futuro será reproducible desde un entorno limpio. No se editarán migraciones ya aplicadas. Las 26 migraciones históricas se conservan fuera de la ruta activa en archive/real-estate/supabase/migrations y no se deben ejecutar para crear el esquema nuevo.

## Bloqueo externo

Antes de crear esquema remoto, el propietario debe proporcionar un project_ref de un proyecto Supabase nuevo y aislado. No conectar Development, Preview y Production a la misma base con escritura.
