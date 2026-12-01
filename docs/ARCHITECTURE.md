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

La clave `service_role` solo se usa en módulos de servidor. El navegador no define roles, propiedad, precios, comisiones ni estados financieros. Los documentos de identidad usan almacenamiento privado y rutas de servidor con autorización y auditoría.

## Principios de producto

- Una cuenta puede comprar y vender.
- Rol, verificación de identidad y estado de cuenta son conceptos separados.
- Los pagos son simulados y no mueven dinero.
- Las métricas ambientales no afirman beneficios evitados sin una metodología aplicable.
- La paleta y tipografía se definen en `src/styles/tokens.css` y `DESIGN.md`.
