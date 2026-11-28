# Paradise

Paradise se reconstruye como un marketplace de economía circular en español de México. El objetivo es facilitar la compra, venta, reutilización, restauración y reciclaje de artículos.

**Dale una segunda vida. Construye un mejor planeta.**

## Estado actual

La reconstrucción está preparando la Fase 04. La portada, los tokens semánticos, las preferencias de tema y los layouts base de Fase 03 están verificados. Aún no ofrece catálogo, autenticación comercial ni transacciones. Consulta PROGRESO.txt para el estado verificado y PLAN_MAESTRO.md para fases, dependencias y criterios.

Las migraciones y documentos anteriores se conservan en archive/real-estate. No forman parte de la aplicación activa. El proyecto Supabase anterior no se usa para el nuevo esquema. No se han cambiado datos remotos ni se ha desplegado esta rama.

## Stack

- Next.js App Router, React y TypeScript estricto.
- Tailwind CSS, tokens semánticos y preferencia de tema.
- Supabase PostgreSQL, Auth y Storage para el entorno aislado.
- pnpm, Vitest y Playwright.

Las versiones y scripts exactos están en package.json y pnpm-lock.yaml. El entorno auditado usa Node 26.13.1 y pnpm 12.19.0.

## Desarrollo local

1. Instala Node y pnpm compatibles con el repositorio.
2. Instala dependencias con pnpm install --frozen-lockfile.
3. No conectes .env.local al proyecto de datos anterior. La aplicación actual no necesita Supabase para renderizar el shell.
4. Cuando el propietario cree y confirme el proyecto aislado, copia .env.example a .env.local y usa sus valores de desarrollo.

Comandos disponibles:

- pnpm dev
- pnpm lint
- pnpm typecheck
- pnpm test
- pnpm build
- pnpm test:e2e

E2E utiliza un build de producción local. Ejecuta pnpm build antes de pnpm test:e2e.

## Estructura

- src/app: rutas y composición Next.js.
- src/features: módulos de negocio, que se incorporan por fase.
- src/components: componentes compartidos.
- src/lib: integraciones y seguridad.
- supabase/migrations: solo migraciones nuevas, reproducibles y para la base aislada.
- docs: arquitectura, operación, seguridad, privacidad y guías.
- archive/real-estate: documentación y migraciones históricas, fuera de las rutas activas.

## Seguridad y operación

Usa solamente datos ficticios. No incluyas documentos reales de identidad ni información financiera. Las comisiones parten de una regla de diseño del 10%, pero no hay cobros reales. No publiques ni cambies producción sin autorización expresa. La revisión legal de las políticas está pendiente antes de operar comercialmente.

## Contribución

Trabaja en rebuild/paradise-circular. Actualiza PROGRESO.txt, CHANGELOG.md y la documentación temática. No hagas push a GitHub ni despliegues sin autorización explícita.
