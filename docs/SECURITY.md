# Seguridad

Paradise aplica autenticación en servidor y políticas de base de datos para separar las cuentas y proteger información privada. Esta guía resume las barreras que deben conservarse al modificar el sistema.

## Identidad y permisos

- Obtén el usuario desde Supabase Auth en servidor; no aceptes el actor del formulario.
- No derives roles desde `user_metadata` ni desde campos editables del perfil.
- Separa rol global, permisos delegados, estado de verificación y estado de cuenta.
- Exige correo confirmado, cuenta activa y autenticación multifactor para operaciones administrativas según el módulo.
- Vuelve a comprobar permisos en la Server Action, repositorio o RPC que ejecuta la mutación.

## Datos y Storage

- Activa Row Level Security (RLS) en tablas expuestas y concede el mínimo acceso necesario.
- Mantén documentos de identidad en un bucket privado; el navegador no debe leerlos ni cargarlos directamente.
- Sirve los documentos mediante handlers de servidor con autorización, auditoría y caché deshabilitada.
- Las fotos de artículos permanecen privadas y se procesan en servidor. Los avatares son públicos y no deben contener información sensible.
- Solo se pueden reutilizar enlaces firmados de fotos obtenidas desde publicaciones públicas vigentes; nunca almacenes en caché enlaces de documentos de identidad, mensajes ni fotos de borradores o moderación. Las URL firmadas públicas duran cinco minutos y su caché de servidor se revalida cada minuto.
- Minimiza datos de API, notificaciones y auditoría. No copies mensajes privados, documentos o secretos a logs.

## Secretos y operaciones

- `SUPABASE_SERVICE_ROLE_KEY` solo puede importarse desde módulos de servidor.
- No uses el prefijo `NEXT_PUBLIC_` para claves privadas.
- Protege operaciones repetibles con idempotencia y vuelve a comprobar propiedad, estado y elegibilidad en PostgreSQL.
- Los pagos y la cartera son internos; no guardes tarjetas, datos bancarios ni webhooks de pago. Una solicitud de retiro solo reserva saldo y no realiza una transferencia.
- Ejecuta pruebas con escritura solo en loopback y datos ficticios.
- Aplica migraciones de forma incremental; no reinicies servicios compartidos ni borres usuarios u objetos remotos durante el desarrollo.

## Reportar una vulnerabilidad

No publiques credenciales, datos personales ni detalles explotables en una incidencia pública. Contacta al propietario del repositorio por un canal privado y comparte los pasos mínimos para reproducir el problema.
