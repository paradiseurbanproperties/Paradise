# Guía administrativa

## Estado

Fase 06 añade `/admin/verificaciones` como cola local para solicitudes ficticias. Servidor y RPC requieren rol `admin` y AAL2; se prohíbe auto-revisión. E2E local verificó lectura auditada `no-store`, fail-closed, decisión y borrado de Storage. Fase 07 añade `/admin/publicaciones`: la cola solo lista artículos pendientes de otros vendedores; las fotos se muestran mediante URL firmada de cinco minutos. La acción aprueba o rechaza con motivo y `transition_listing` repite el control AAL2, estado y autoría en Postgres. E2E local recorrió aprobación con foto real en Storage. Los roles de prueba existen solo durante E2E en la pila loopback y se limpian al finalizar.

## Reglas previstas

El acceso administrativo se autoriza en servidor y base de datos. Se aplicará mínimo privilegio, MFA para acciones sensibles, auditoría minimizada y separación de funciones. Un administrador no puede aprobar su propia identidad ni modificar unilateralmente una transacción en beneficio propio.

El bucket `identity-documents` no tiene acceso directo por RLS para usuarios o administradores. El proxy de vista previa exige admin+AAL2, registra antes/después y sirve `no-store`, sin URL firmada; un test local revoca temporalmente el permiso del finalizador y confirma 503 sin entregar bytes. pgTAP prueba que el finalizador se niega a borrar metadata mientras Storage aún tiene el objeto. E2E confirma borrado inmediato y retención Cron local. No admite documentos reales.

Para probar localmente, el propietario debe asignar el rol `admin` a una cuenta de prueba únicamente en la pila local, configurar TOTP y entrar a `/admin/verificaciones`. No crear administradores ni manipular roles en el Supabase remoto del producto anterior. La configuración remota no está conectada/verificada.

La cola `/admin/publicaciones` comparte el guard de MFA AAL2 del layout. La [Política de publicaciones](/politica-de-publicaciones) define artículos prohibidos y la pantalla pública conserva su versión vigente. Los motivos disponibles para rechazo son artículo prohibido, información incompleta, política de imágenes u otro. Las decisiones aparecen en `listing_status_history`; un administrador no puede aprobar su propia publicación. La revisión es manual y no certifica autenticidad o seguridad del producto; apelaciones y conservación de reportes requieren definición legal.

La cola `/admin/reportes` requiere admin+AAL2 y muestra reportes abiertos de publicaciones de otras personas, incluida la identidad pública del reportante para moderación. El vendedor no puede consultar esa identidad, los detalles ni el historial del reporte. La persona administradora puede retirar una publicación por infracción confirmada o cerrar el reporte sin retirarla; si el artículo ya cambió de estado, la resolución se registra como no disponible. La base vuelve a validar permisos, estado y conflicto de interés en cada decisión. Las acciones generan eventos append-only. Este flujo se probó solo en Supabase local; no inspecciona de forma general conversaciones o contenido privado.
