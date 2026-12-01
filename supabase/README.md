# Supabase

Esta carpeta contiene la configuración local, migraciones y pruebas pgTAP. Las migraciones versionadas son la fuente de verdad del esquema.

## Contenido

- `config.jsonc`: configuración local de Supabase
- `migrations/`: cambios incrementales de esquema, funciones, grants y RLS
- `tests/`: pruebas SQL de reglas y autorización
- `seed.sql`: datos de referencia para el entorno efímero de pruebas

## Desarrollo y pruebas

Usa una instancia loopback aislada o un proyecto Development separado. No conectes `db reset`, pgTAP ni fixtures de escritura a Production o Preview.

Consulta la ayuda de la CLI instalada antes de ejecutar comandos. La suite de CI reconstruye una base efímera y ejecuta migraciones y pgTAP; ese reset pertenece solo a su runner.

## Migraciones

- Crea una migración nueva para cada cambio de esquema.
- No edites migraciones que ya se aplicaron.
- Activa RLS en tablas expuestas y valida grants, policies y funciones.
- Regenera `src/types/database.types.ts` desde la base local tras los cambios de esquema.
- Aplica cambios remotos de forma incremental después de validar la migración y el destino.

Los documentos de identidad permanecen en Storage privado. Las pruebas usan solo archivos ficticios y los helpers E2E comprueban loopback antes de escribir datos.
