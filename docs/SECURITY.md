# Seguridad

## Estado

Fase 04 prepara el diseño de datos, pero no ha implementado autenticación comercial, roles, RLS de marketplace ni documentos de identidad. Las políticas del proyecto Supabase anterior no son evidencia de seguridad para esta aplicación y no se modificarán.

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

Cada módulo documentará sus pruebas negativas de autorización, RLS, Storage y datos privados en docs/TESTING.md. No declarar controles implementados hasta ejecutar pruebas pertinentes.
