# Historial de versiones

## Próxima actualización

- El resumen administrativo vuelve a mostrar métricas: el contrato del repositorio ahora acepta la respuesta SQL antes de añadir los indicadores de conversión.
- El registro ofrece reenviar el enlace de confirmación con hCaptcha y distingue entre solicitar el correo y su entrega. La configuración de un proveedor SMTP en Supabase sigue siendo necesaria para enviar a direcciones externas.
- Las fotografías públicas usan una ruta estable que genera un enlace de Storage al solicitar cada imagen, para evitar que la página conserve enlaces caducados.
- Se corrigieron los checks de GitHub: el smoke test cubre el control de tema actual, los tipos de Supabase siguen las migraciones y pgTAP valida las transiciones de pagos y permisos vigentes.
- Se añadió una cartera interna que acredita el neto al completar una venta. Los vendedores pueden solicitar retiros de saldo disponible y cancelar solicitudes pendientes; administración puede rechazarlas y devolver el saldo. No se envían transferencias ni se recopilan datos bancarios.
- Se agregó checkout de compra protegida con método interno fijo, retención de estado y aviso al vendedor. La confirmación de recepción libera la operación; los perfiles privados muestran compras y ventas recientes.
- Las reclamaciones abiertas bloquean cambios de estado y reembolsos. El panel administrativo muestra el importe y el estado de cada operación, y permite a un administrador con MFA AAL2 liberar la operación o registrar su reembolso.
- El checkout y las pantallas financieras explican que Paradise no solicita datos bancarios ni realiza cargos o transferencias.
- La identidad pública y las categorías activas se reutilizan durante 60 segundos entre solicitudes. Las páginas públicas ya no consultan el rol administrativo y los paneles y el menú evitan precargar rutas costosas sin una acción del usuario. Las funciones de Vercel se ejecutan en `sfo1`, más cerca del proyecto Supabase.
- Se redujeron las consultas repetidas de identidad y fichas dentro de una misma solicitud; la ficha registra las visitas después de responder y los archivos públicos dejan de pasar por la renovación de sesión.
- Se añadieron precios preferenciales por cantidad y solicitud de cotización privada desde publicaciones al mayoreo.
- Se incorporó el registro y revisión administrativa de instituciones, solicitudes públicas de donación y seguimiento hasta la confirmación de entrega.
- Las estadísticas públicas suman donaciones confirmadas, escuelas beneficiadas y cantidad orgánica declarada en gramos o kilogramos, sin afirmar emisiones o residuos evitados.
- Las fichas reorganizan fotos, precio, datos del vendedor y contacto; las publicaciones aceptan una zona aproximada seleccionada en mapa.
- Las fichas anteriores muestran un punto de referencia común en Ciudad de México, identificado explícitamente. El selector de ubicación usa OpenFreeMap; la ficha pública usa teselas raster de OpenStreetMap.
- El mapa conserva calles legibles también en modo oscuro; las fichas distribuyen descripción, detalles, vendedor y ubicación en una cuadrícula adaptable y sin desbordes en móvil.
- Las fichas públicas muestran las calles sin depender de WebGL, con marcador y controles de zoom.
- La ficha separa descripción y detalles de vendedor, mapa y contacto en columnas que conservan la misma alineación del encabezado; en pantallas pequeñas vuelve a una sola columna.
- Los mapas de lectura inicializan su capa de mapa igual que el selector de ubicación y muestran el punto guardado en la publicación.

## Versión de demostración · 1 de diciembre de 2026

Paradise Circular reúne en una aplicación los flujos de marketplace y administración.

- Navegación con transiciones breves, títulos revelados, aparición escalonada de artículos y respuesta animada en controles.
- Las preferencias de movimiento reducido conservan señales de estado y quitan los desplazamientos.

- Catálogo con búsqueda, filtros, publicaciones y favoritos
- Perfiles públicos, fotos de perfil, mensajería y notificaciones
- Ofertas, operaciones, pagos simulados, entregas, reembolsos de demostración y reseñas
- Reportes, disputas, moderación y verificación de identidad con acceso privado
- Administración de categorías, permisos, finanzas y factores ambientales
- Diseño adaptable, modo claro y oscuro, iconografía de marca y navegación accesible

La versión no procesa dinero real y no presenta beneficios ambientales sin una metodología aplicable. Los términos y el aviso de privacidad requieren revisión profesional antes de una operación comercial.
