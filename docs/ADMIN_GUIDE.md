# Guía administrativa

## Estado

Fase 06 añade `/admin/verificaciones` como cola administrativa local para solicitudes ficticias. El servidor verifica rol `admin` desde `user_roles` y AAL2; el RPC repite ambas comprobaciones y prohíbe auto-revisión. E2E HTTP local verificó la cola, lectura JPEG auditada con `no-store`, rechazo fail-closed sin bytes, decisión y borrado inmediato de Storage. Fase 07 agrega la transición SQL para aprobar o rechazar publicaciones con admin+AAL2 y prohíbe aprobar artículos propios, pero aún no hay una interfaz de moderación de publicaciones. El rol de la cuenta E2E se crea solo en la pila local y se revoca al terminar.

## Reglas previstas

El acceso administrativo se autoriza en servidor y base de datos. Se aplicará mínimo privilegio, MFA para acciones sensibles, auditoría minimizada y separación de funciones. Un administrador no puede aprobar su propia identidad ni modificar unilateralmente una transacción en beneficio propio.

El bucket `identity-documents` no tiene acceso directo por RLS para usuarios o administradores. El proxy de vista previa exige admin+AAL2, registra antes/después y sirve `no-store`, sin URL firmada; un test local revoca temporalmente el permiso del finalizador y confirma 503 sin entregar bytes. pgTAP prueba que el finalizador se niega a borrar metadata mientras Storage aún tiene el objeto. E2E confirma borrado inmediato y retención Cron local. No admite documentos reales.

Para probar localmente, el propietario debe asignar el rol `admin` a una cuenta de prueba únicamente en la pila local, configurar TOTP y entrar a `/admin/verificaciones`. No crear administradores ni manipular roles en el Supabase remoto del producto anterior. La configuración remota no está conectada/verificada.
