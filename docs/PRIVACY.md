# Privacidad

Esta guía resume el tratamiento técnico de datos en Paradise. Las páginas `/privacidad` y `/terminos` son borradores académicos y requieren revisión profesional antes de cualquier operación comercial.

## Datos de cuenta y contenido

Supabase Auth conserva correo y credenciales de acceso. El perfil puede incluir nombre público, usuario, biografía, municipio y foto opcional. El correo y domicilio exacto no aparecen en el perfil público.

Las publicaciones, conversaciones, ofertas, operaciones, reseñas, reportes y notificaciones contienen la información necesaria para sus funciones. Los mensajes y notificaciones son privados para las cuentas participantes; la administración no tiene un inbox general.

Los perfiles institucionales pueden mostrar el nombre, tipo de organización, sitio web y municipio/estado después de su aprobación. Las solicitudes abiertas son públicas; las notas de una oferta y su estado solo se muestran a quien dona y a la institución destinataria. No incluyas datos personales de estudiantes, pacientes u otros beneficiarios.

## Fotos y documentos

Las fotos de artículos se guardan en Storage privado y se sirven mediante URLs temporales según la visibilidad del artículo. Las fotos de perfil se guardan en el bucket público `avatars`; cualquier persona puede verlas junto al perfil o publicación.

El flujo de verificación puede recibir nombre completo, fecha de nacimiento, domicilio y una imagen del documento. Solo personal activo con permiso `verification` y MFA AAL2 puede consultar la solicitud pendiente. Cada lectura queda auditada y el documento no usa URLs públicas ni OCR o reconocimiento facial.

La política técnica programa la purga del documento y los campos privados 24 horas después de la decisión. Los reintentos ocurren en ciclos posteriores. Las solicitudes sin decisión vencen a los siete días; metadatos mínimos e historial tienen un plazo técnico de 90 días. Estos plazos no sustituyen una política legal aprobada.

## Ubicación y métricas

La búsqueda por zona requiere permiso explícito del navegador. Paradise redondea la ubicación del visitante a una zona aproximada, la mantiene en memoria durante la búsqueda y no la guarda en la URL ni el perfil. Al publicar, el vendedor puede elegir un punto en el mapa; el servidor lo redondea a dos decimales antes de guardarlo. Solo se muestra para artículos activos y se elimina al pausarlos, reservarlos, rechazarlos, venderlos o archivarlos. Las publicaciones activas que ya existían usan un punto de referencia común en Ciudad de México, identificado como tal en la ficha.

El selector para elegir una ubicación usa OpenFreeMap. Las fichas públicas descargan directamente teselas raster de OpenStreetMap para mostrar las calles sin depender de WebGL. En ambos casos, el proveedor recibe solicitudes de red para la zona aproximada mostrada, además de metadatos técnicos de conexión del navegador. La ubicación visible tiene precisión aproximada y no revela una dirección exacta.

El catálogo conserva conteos agregados por publicación y hora UTC. Estos conteos miden solicitudes de página, no personas únicas.

## Exportación y cierre de cuenta

Desde **Mi cuenta → Seguridad** puedes descargar un JSON de los datos principales y solicitar el cierre de la cuenta. La exportación no contiene archivos binarios. El cierre puede bloquearse mientras existan operaciones abiertas.

El sistema anonimiza parte del perfil y conserva registros necesarios para integridad de operaciones, auditoría y reseñas. La eliminación de Auth usa baja reversible del proveedor y no equivale a borrar físicamente todos los rastros. El proceso y los plazos requieren revisión legal.

## Contacto y revisión

Antes de operar comercialmente, define quién es responsable del tratamiento, base legal, canales de derechos, conservación de reportes y procedimiento de rectificación o eliminación. Esta guía describe el comportamiento técnico y no constituye asesoría legal.
