# Seguridad

## Estado

Fase 04 tiene un borrador local de RLS y privilegios para perfiles públicos, roles confiables, preferencias, consentimientos y categorías en `supabase/migrations/20261128214552_marketplace_foundation.sql`. El SQL aún no ha sido aplicado ni probado bajo roles PostgreSQL. No hay autenticación comercial, autorización administrativa validada, buckets nuevos ni documentos de identidad implementados. Las políticas del proyecto Supabase anterior no son evidencia de seguridad para esta aplicación y no se modificarán.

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

Estos son controles expresados en el borrador SQL, no evidencia de que ya protejan una base: falta ejecutar pruebas negativas con `anon`, dos usuarios autenticados y `service_role`, además de verificar policies, grants, trigger, reinicio desde cero y Storage en un entorno aislado. Cada módulo registrará esos resultados en docs/TESTING.md. No declarar controles como verificados antes de ejecutar las pruebas.
