# API

## Estado

No hay endpoints de negocio activos en el shell actual. Los Route Handlers se incorporarán dentro de src/app/api conforme se habiliten módulos.

## Convenciones

- Validar request y respuesta con esquemas tipados.
- Validar identidad, permisos y propiedad en el servidor.
- Usar errores seguros que no revelen secretos, existencia de cuentas ni datos ajenos.
- Limitar tamaño y frecuencia de solicitudes sensibles.
- Aplicar idempotencia a acciones financieras y transaccionales.
- No devolver documentos privados, coordenadas exactas o datos de otros participantes sin autorización.
- Probar cada handler con casos válidos, inválidos y no autorizados.

Los contratos y métodos disponibles se actualizarán cuando se implemente cada fase.
