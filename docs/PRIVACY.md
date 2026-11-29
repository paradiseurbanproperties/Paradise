# Privacidad

## Estado

Las páginas `/terminos` y `/privacidad` son borradores académicos que indican la revisión profesional pendiente antes de operar comercialmente. Signup exige aceptar las versiones actuales y guarda ambos consentimientos con fecha de base de datos. No solicitar identificaciones reales durante desarrollo, seeds o pruebas. Fase 06 ya probó en local el upload de un fixture ficticio sin datos personales; no es un flujo aprobado para identidades reales ni para operar.

## Principios

- Minimizar datos y separar perfil público de información privada.
- No exponer correo, domicilio exacto, documentos ni información financiera en perfiles públicos.
- Los favoritos son privados por cuenta: no aparecen en perfiles, catálogo público, conteos de reputación ni analítica compartida. La relación no duplica título, precio, vendedor o imágenes del artículo.
- La ubicación del visitante se solicita solo tras pulsar “Buscar con mi zona aproximada” y aceptar el permiso del navegador. Se redondea a dos decimales (~1 km) antes de enviarse al servidor y de nuevo allí; el valor no se persiste ni se incluye en URL, analytics o logs de aplicación. La interfaz conserva la coordenada redondeada únicamente en memoria mientras esa página permanece abierta; al quitar la búsqueda, se borra de memoria. El backend recibe la zona aproximada y responde resultados públicos con distancia entera aproximada, nunca coordenadas.
- El vendedor puede compartir voluntariamente una zona redondeada para una publicación activa. Se guarda en un esquema privado accesible únicamente mediante RPCs que vuelven a validar al propietario. Se borra al pausar, rechazar, vender, archivar o eliminar el artículo; el dueño puede quitarla manualmente mientras esté activa. El catálogo público no devuelve la zona almacenada.
- La geolocalización y el radio están verificados solo con Supabase local y coordenadas sintéticas. La interacción opt-in no equivale a revisión profesional del aviso/consentimiento legal; revisar base jurídica, plazos y controles de abuso antes de exponer el servicio públicamente. Se mantienen los filtros manuales por municipio/estado aproximados.
- El correo vive en Supabase Auth y no se copia al perfil público. `/perfil/[username]` expone solo nombre de usuario, nombre público, biografía, municipio y fecha de creación.
- Consentimientos se guardan en filas separadas y versionadas en la transacción de alta. Los valores actuales identifican los documentos como borradores académicos.
- La aceptación de la Política de publicaciones se registra aparte en `listing_policy_acceptances` por usuario y versión, con fecha del servidor. La UI requiere la casilla y la Server Action llama una RPC no accesible a usuarios autenticados; el cliente solo puede consultar sus propias aceptaciones. No hay escritura, actualización ni borrado desde el navegador. La regla de conservación y los derechos sobre estos registros siguen sujetos a revisión legal.
- `identity-documents` se conserva privado. Fase 06 quitó las policies cliente de SELECT/INSERT; solo un Route Handler server-only con Service Role almacena bytes ya reescritos. La página ofrece `public/demo/verificacion-ficticia.png`, que no contiene nombre, imagen facial, folio o domicilio. El servidor compara SHA-256 exacto; archivos arbitrarios, incluidos documentos reales, se rechazan.
- La entrega a revisores es un proxy autenticado con rol admin+AAL2, eventos de auditoría y `Cache-Control: no-store`; no se expone object key a otros usuarios ni se emite una URL firmada reutilizable. La auditoría no almacena bytes, URL, token ni texto libre.
- El servidor intenta eliminar el binario al terminar una revisión. Una función SQL conserva la metadata si el objeto aún aparece en Storage. Solicitudes pendientes caducan técnicamente a los 7 días; el Cron local autenticado volvió a intentar y eliminó un objeto expirado en E2E. Estados/eventos se purgan después de 90 días; son decisiones técnicas académicas, no una política legal ni una garantía de disponibilidad.
- El flujo exige `PARADISE_IDENTITY_DEMO_ENABLED=true`, Supabase loopback y entorno no Production/Vercel. E2E local comprobó bytes inválidos, fixture permitido, TOTP, cola, proxy admin, borrado inmediato y retención local. No se recopilaron documentos reales ni se desplegó Storage remotamente.
- Los reportes conservan motivo, detalles y snapshot del título para que el reportante consulte su caso y el equipo AAL2 pueda moderarlo. El vendedor no puede leer quién lo reportó ni el contenido. La base pone en `NULL` las referencias a usuarios eliminados y conserva snapshots operativos; el periodo de conservación, eliminación/anonimización de reportes y tratamiento de solicitudes de derechos aún no están definidos y requieren revisión legal antes de operar.
- No usar OCR, reconocimiento facial o biometría sin autorización independiente.
- Definir exportación, rectificación, eliminación, anonimización y conservación legal.
- No guardar PII, secretos ni mensajes privados íntegros en auditoría o analítica.

Usar archivos de identidad ficticios claramente marcados como demostración. Una revisión visual no garantiza por sí sola la autenticidad de una identidad. La ruta de alta no solicita identificaciones, CURP ni domicilio.
