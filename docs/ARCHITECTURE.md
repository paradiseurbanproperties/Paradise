# Arquitectura

Paradise es un monolito modular. Next.js organiza las rutas y renderiza la interfaz; Supabase gestiona autenticación, PostgreSQL y archivos.

## Recorrido de una solicitud

```mermaid
flowchart LR
    browser[Navegador] --> app[Next.js App Router]
    app --> feature[Módulo en src/features]
    feature --> action[Acción o consulta de servidor]
    action --> auth[Supabase Auth]
    action --> db[PostgreSQL y RLS]
    action --> storage[Supabase Storage]
```

Las rutas componen vistas de `src/features`. Los módulos de servidor validan la entrada y la autorización antes de consultar repositorios o invocar una función de base de datos.

En las rutas públicas, `src/proxy.ts` renueva la sesión solo para rutas de la aplicación, no para fuentes, imágenes ni otros archivos públicos. `getCurrentIdentity` y la consulta de una ficha comparten su resultado durante una misma solicitud con `React.cache`; no comparten datos entre usuarios ni solicitudes. El registro de una visita a una ficha se ejecuta después de enviar la respuesta, para que una demora en esa métrica no bloquee el contenido.

La identidad pública del sitio, las categorías activas y las URL firmadas de imágenes de publicaciones visibles usan una caché de servidor de 60 segundos. Las consultas con sesión, permisos, mensajes y datos privados quedan fuera. Las páginas públicas consultan el perfil del usuario sin solicitar su rol administrativo; las rutas privadas sí verifican ese rol. Al guardar la identidad del sitio o una categoría desde administración, la acción invalida su etiqueta de caché para que el cambio sea inmediato.

## Límites de los módulos

| Ubicación | Responsabilidad |
| --- | --- |
| `src/app` | Rutas, layouts, metadata y Route Handlers |
| `src/features` | Casos de uso, esquemas, acciones y repositorios por dominio |
| `src/components` | Navegación y controles compartidos |
| `src/lib` | Clientes, seguridad y utilidades compartidas |
| `src/styles` | Tokens, temas y estilos de interfaz |
| `supabase/migrations` | Esquema, políticas y funciones versionadas |
| `supabase/tests` | Pruebas SQL de permisos e invariantes |

## Datos y autorización

PostgreSQL conserva artículos, perfiles, operaciones y metadata. Supabase Storage contiene los archivos. Las tablas expuestas aplican Row Level Security (RLS); las funciones de base y los repositorios vuelven a comprobar permisos.

Las fotos de publicaciones visibles usan `/api/publicaciones/[listingId]/imagen`. La ruta comprueba la imagen con las políticas públicas de la base y genera un enlace nuevo de Storage por solicitud, evitando que una página abierta conserve un enlace vencido.

La clave `service_role` solo se usa en módulos de servidor. El navegador no define roles, propiedad, precios, comisiones ni estados financieros. Los documentos de identidad usan almacenamiento privado y rutas de servidor con autorización y auditoría.

## Principios de producto

- Una cuenta puede comprar y vender.
- Rol, verificación de identidad y estado de cuenta son conceptos separados.
- Los pagos son simulados y no mueven dinero.
- Las métricas ambientales no afirman beneficios evitados sin una metodología aplicable.
- La paleta y tipografía se definen en `src/styles/tokens.css` y `DESIGN.md`.
