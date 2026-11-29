# Guía de usuario

## Estado

La cuenta local permite registrarse con email, confirmar el correo desde Mailpit, iniciar/cerrar sesión, recuperar y cambiar la contraseña, editar un perfil y consultar una vista pública que omite el correo. El CAPTCHA se valida con el Turnstile dummy de pruebas, solo en la pila local. Los términos y el aviso son borradores académicos.

En Fase 07, la sesión puede crear, editar y duplicar borradores en `/cuenta/publicaciones`; la copia conserva campos del artículo, crea un título «Copia de…» y no copia las fotos. En el editor, la vista previa y el historial de precios son privados para la persona dueña. Se pueden subir hasta diez fotos, reordenarlas o eliminarlas; el servidor acepta JPEG/PNG/WebP, quita metadatos y guarda WebP. Para enviar a revisión hay que aceptar la versión vigente de la [Política de publicaciones](/politica-de-publicaciones), tener correo confirmado, identidad aprobada y cuenta activa. La pantalla no publica directamente ni vende: una persona administradora con MFA revisa y decide.

Una persona con sesión puede denunciar una publicación activa de otra cuenta en `/publicaciones/{id}/denunciar`. El vendedor no ve quién reportó ni los detalles; la persona que reporta puede consultar el estado y la resolución en `/cuenta/reportes`. Solo se permite un reporte abierto por cuenta y publicación; una vez resuelto puede iniciarse otro. `/admin/reportes` es una cola privada con MFA. El enlace desde el catálogo todavía depende de Fase 08, porque el catálogo público aún no está disponible. El recorrido se probó con Auth, Postgres y Storage locales y cuentas sintéticas. El flujo de verificación demostrado usa únicamente un fixture ficticio local.

Cuando estén disponibles, esta guía explicará registro, confirmación de correo, verificación, publicaciones, búsqueda, ofertas, pagos simulados, entregas, reseñas, privacidad e impacto ambiental, indicando límites y estados reales.
