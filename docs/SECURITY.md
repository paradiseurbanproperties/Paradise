# Seguridad

## Estado

Fase 04 tiene migraciones locales para perfiles, roles confiables, preferencias, consentimientos, categorías y Storage. `supabase db reset` aplicó ambas migraciones a Postgres local y 49 aserciones pgTAP pasaron; no hay cambios remotos. Los buckets `listing-images` e `identity-documents` son privados; las policies de objeto se limitan a la carpeta UID del usuario. La revisión administrativa de identidades no tiene acceso directo todavía; Fase 06 debe implementarla en servidor con permisos y auditoría. No hay Auth comercial ni flujo real de documentos. Las políticas del Supabase anterior no son evidencia para esta aplicación y no se modificarán.

## Controles requeridos

- Validar entradas y autorización en servidor; no confiar en estados enviados por el navegador.
- RLS en tablas expuestas, Storage privado para datos sensibles y mínimo privilegio.
- Nunca exponer service_role, claves secretas ni tokens en código de cliente, logs o Git.
- Proteger operaciones sensibles con rate limiting, límites de solicitudes, idempotencia y auditoría minimizada.
- Evitar IDOR, XSS, CSRF donde aplique, escalamiento de privilegios y caché pública de datos privados.
- MFA para operaciones administrativas sensibles; separación de permisos y revisiones auditables.
- Usar CAPTCHA integrado con Auth sin validar dos veces un token de un solo uso.
- No recopilar identificaciones reales ni datos de pago reales en la fase académica.

## Verificación

La migración limita el cliente a crear/editar su propio perfil, administrar sus preferencias, leer sus consentimientos y asignaciones de rol y consultar categorías activas. Los roles no son escribibles por `anon` ni `authenticated`; los consentimientos son de solo lectura para el cliente y el servidor de confianza será su único escritor. `accepted_at` queda bajo el valor por defecto de PostgreSQL. El schema `private` no se expone a la API.

Las 49 pruebas ejercitan roles PostgreSQL, visibilidad de filas y mutaciones cruzadas, configuración de buckets, metadata de objetos y políticas por UID. Un smoke test HTTP local adicional validó uploads, descargas y signed URL de un PNG sintético, con denegación entre cuentas. `db lint` no encontró errores en `public`; el análisis de `storage` señaló patrones dinámicos en funciones instaladas por Supabase, fuera de las migraciones del producto. No se verificó detección de MIME real frente a bytes falsificados, endpoint administrativo auditado ni integración remota. No extrapolar cobertura local a proyectos remotos.
