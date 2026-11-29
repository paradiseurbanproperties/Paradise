# API

## Estado

Todavía no hay una API REST de negocio. La autenticación se realiza mediante Server Actions tipadas en `src/features/auth/actions.ts`; el único Route Handler de esta etapa es `GET /auth/callback`, que intercambia el código PKCE por sesión en servidor y acepta solo una ruta interna segura como destino. No expone datos o secretos.

Las acciones de autenticación validan entradas con Zod, obtienen CAPTCHA de Supabase Auth mediante el cliente SSR y no guardan el token. Signup exige la versión vigente de términos y privacidad, devuelve mensajes que no enumeran cuentas y el trigger de Auth crea los registros base de manera atómica. Las acciones privadas verifican la sesión en servidor; RLS es una barrera adicional. No hay operaciones comerciales disponibles.

## Convenciones

- Validar request y respuesta con esquemas tipados.
- Validar identidad, permisos y propiedad en el servidor.
- Usar errores seguros que no revelen secretos, existencia de cuentas ni datos ajenos.
- Limitar tamaño y frecuencia de solicitudes sensibles.
- Aplicar idempotencia a acciones financieras y transaccionales.
- No devolver documentos privados, coordenadas exactas o datos de otros participantes sin autorización.
- Probar cada handler con casos válidos, inválidos y no autorizados.

Los contratos y métodos disponibles se actualizarán cuando se implemente cada fase.
