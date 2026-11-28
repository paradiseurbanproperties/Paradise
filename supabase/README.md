# Supabase — Paradise Circular

## Estado

No hay una base de datos nueva vinculada ni migraciones activas del marketplace todavía. El archivo local supabase/config.jsonc es configuración de desarrollo; por sí solo no vincula este repositorio a un proyecto remoto.

El proyecto Supabase previamente conectado pertenece a la aplicación anterior y contiene datos y objetos. No ejecutar allí migraciones, seeds, pruebas de escritura ni operaciones de Storage.

## Preparar el entorno aislado

El propietario debe crear un proyecto separado en Supabase Dashboard, seleccionar organización, región y plan, configurar una contraseña fuerte y facilitar el project_ref para vincular el MCP. Después se documentará la separación Development, Preview y Production. No compartir contraseñas ni tokens en el chat o en Git.

## Reglas

- Crear migraciones nuevas y reproducibles solo para el project_ref confirmado.
- No copiar migraciones del archivo histórico a la ruta activa. Se conservan en archive/real-estate/supabase/migrations.
- Activar RLS en tablas expuestas y policies específicas por operación y propietario.
- Mantener documentos de identidad en Storage privado; para pruebas solo usar archivos ficticios.
- service_role y secret keys son exclusivamente de servidor y no se guardan en el navegador.
- No usar Preview con claves que puedan escribir en una base de producción.
- Generar los tipos TypeScript desde el esquema aislado cuando se cree.
