# Guía administrativa

El panel `/admin` reúne herramientas de revisión, moderación y operación. Las acciones sensibles requieren una cuenta activa, correo confirmado y autenticación multifactor (MFA) con nivel AAL2.

## Acceder al panel

Inicia sesión y completa MFA en **Mi cuenta → Seguridad**. Abre **Panel de administración** desde la cuenta o visita `/admin`.

El rol global `admin` habilita las herramientas globales. Los permisos delegados `accounts`, `verification` y `moderation` habilitan solo sus módulos asignados. `/admin/permisos` permite a un administrador global asignar o retirar esos permisos con un motivo; no concede el rol global.

La aplicación no tiene una acción para crear otro administrador global. Esa asignación requiere una operación controlada por una persona operadora con privilegios de base de datos. No otorgues roles desde metadata del perfil.

## Revisar colas

- **Publicaciones**: revisa artículos pendientes de otras cuentas y aprueba o rechaza con un motivo.
- **Instituciones**: revisa el nombre, tipo y localidad declarados por escuelas, organizaciones, instituciones públicas y comunidades. Aprobar habilita sus solicitudes públicas de donación.
- **Verificaciones**: el personal con permiso `verification` puede revisar los datos y el documento pendiente mediante una ruta privada auditada. No puede revisar su propia solicitud.
- **Reportes y reseñas**: consulta el contenido necesario para resolver el caso. Los reportes no muestran la conversación completa.
- **Disputas**: registra la resolución del caso; el módulo no cambia por sí mismo un pago u operación.
- **Eliminaciones**: reintenta solicitudes iniciadas por sus titulares cuando el flujo lo permite.

## Operación y configuración

- **Finanzas**: filtra operaciones, revisa agregados y descarga CSV. Volumen, comisión y pagos del ledger son simulados; los cierres externos son declaraciones del vendedor.
- **Categorías e identidad pública**: actualiza la información pública y sus opciones disponibles.
- **Sostenibilidad**: revisa factores ambientales versionados. Aprobar un factor no lo convierte automáticamente en una métrica ambiental publicada.
- **Auditoría**: consulta eventos administrativos minimizados; no uses la bitácora para copiar documentos o mensajes privados.

## Privacidad y separación de funciones

Usa la información personal solo para resolver la solicitud correspondiente. La lectura de documentos queda auditada y no debe copiarse a notas, mensajes o capturas. Las solicitudes de identidad conservan los datos y el archivo durante el plazo de retención indicado en el [aviso de privacidad](PRIVACY.md).

Una persona no debe revisar su propia solicitud, publicación o reporte cuando exista un control de conflicto. Los controles de acceso se aplican en el servidor y en PostgreSQL, no solo en la interfaz.
