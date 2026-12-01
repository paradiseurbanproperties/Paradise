# Rutas e interfaces de servidor

Paradise usa Next.js App Router. Las páginas componen módulos de producto y las operaciones sensibles pasan por Server Actions, repositorios de servidor o Route Handlers.

## Rutas de producto

| Área | Rutas principales |
| --- | --- |
| Catálogo | `/`, `/publicaciones`, `/publicaciones/[listingId]` |
| Mayoreo y donaciones | `/mayoreo`, `/donaciones`, `/cuenta/donaciones` |
| Acceso | `/registro`, `/iniciar-sesion`, `/recuperar`, `/nueva-contrasena` |
| Cuenta | `/cuenta`, `/cuenta/publicaciones`, `/cuenta/favoritos`, `/cuenta/mensajes`, `/cuenta/operaciones`, `/cuenta/cartera` |
| Administración | `/admin`, `/admin/publicaciones`, `/admin/verificaciones`, `/admin/finanzas`, `/admin/cartera`, `/admin/reportes` |
| Revisión de instituciones | `/admin/instituciones` |

Las páginas de cuenta requieren sesión. Las rutas administrativas requieren rol global o permiso delegado, cuenta activa, correo confirmado y el nivel de autenticación multifactor que corresponda.

## Route Handlers

| Ruta | Uso |
| --- | --- |
| `/api/cuenta/datos` | Exportar los datos principales de la cuenta |
| `/api/cuenta/publicaciones/[listingId]/imagenes` | Validar y procesar imágenes de una publicación propia |
| `/api/verificaciones/identidad` | Gestionar la solicitud de verificación según el ambiente |
| `/api/verificaciones/documento` | Atender el flujo de demostración ficticia permitido en loopback |
| `/api/admin/verificaciones/[requestId]/documento` | Servir al personal autorizado el documento pendiente, con auditoría y `no-store` |
| `/api/admin/finanzas/export` | Descargar el reporte financiero filtrado como CSV |
| `/api/internal/purge-verifications` | Ejecutar la retención programada mediante un secreto de servidor |

Los contratos detallados y sus validadores viven junto a cada módulo en `src/features` y `src/app/api`. No publiques endpoints de negocio alternos que omitan las mismas comprobaciones.

## Reglas de implementación

- Valida parámetros y cuerpos con los esquemas del módulo.
- Obtén la identidad desde la sesión del servidor; nunca aceptes un actor enviado por el cliente.
- Comprueba propiedad, rol, alcance y estado antes de mutar datos.
- Usa RPC para transiciones que deben ser atómicas o volver a comprobar autorización en PostgreSQL.
- Los ofrecimientos de donación y sus transiciones pasan por `submit_donation_offer` y `transition_donation_offer`; las cantidades solo se cuentan cuando la institución confirma la recepción.
- `get_public_listing_approximate_location` devuelve únicamente coordenadas redondeadas de publicaciones activas. `set_my_listing_approximate_location` verifica la propiedad y guarda solo zonas de dos decimales.
- Responde `no-store` a información privada y minimiza cada DTO.
- Mantén secretos y clientes privilegiados en módulos `server-only`.
