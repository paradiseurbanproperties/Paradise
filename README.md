# Paradise

Paradise se reconstruye como un marketplace de economía circular en español de México. El objetivo es facilitar la compra, venta, reutilización, restauración y reciclaje de artículos.

**Dale una segunda vida. Construye un mejor planeta.**

## Estado actual

Las Fases 05–07 (autenticación, perfil, verificación ficticia y publicaciones con moderación) están verificadas únicamente en la pila local. La Fase 07 incluye política versionada, borradores duplicables, fotos WebP saneadas, preview privada, historial de precio y denuncias. El primer bloque de la Fase 08 ya presenta `/publicaciones`, búsqueda española indexada, filtros combinables, paginación y fichas reales con imágenes firmadas; la fase sigue en curso mientras favoritos y otras tareas del catálogo quedan pendientes. Ninguna prueba local acredita un servicio remoto. Consulta PROGRESO.txt para evidencia y PLAN_MAESTRO.md para las puertas de fase.

Las migraciones y documentos anteriores se conservan en archive/real-estate. No forman parte de la aplicación activa. El proyecto Supabase anterior no se usa para el nuevo esquema. No se han cambiado datos remotos ni se ha desplegado esta rama.

## Stack

- Next.js App Router, React y TypeScript estricto.
- Tailwind CSS, tokens semánticos y preferencia de tema.
- Supabase PostgreSQL, Auth y Storage, validados localmente; ningún proyecto remoto nuevo está vinculado.
- pnpm, Vitest y Playwright.

Las versiones y scripts exactos están en package.json y pnpm-lock.yaml. El entorno auditado usa Node 26.13.1 y pnpm 12.19.0.

## Desarrollo local

1. Instala Node y pnpm compatibles con el repositorio.
2. Instala dependencias con pnpm install --frozen-lockfile.
3. No conectes `.env.local` al proyecto de datos anterior. El registro requiere Supabase local o un proyecto aislado y una clave pública de Turnstile.
4. Para pruebas integrales, inicia la pila local con el secreto dummy oficial de Turnstile y ejecuta `pnpm test:e2e:local`. `pnpm test:e2e:local:captcha-fail` cambia la configuración CAPTCHA local de Auth y la restaura al terminar; ambos comandos conservan los datos de la base local.
5. Cuando el propietario cree y confirme el proyecto aislado, configura `.env.local` con sus valores públicos. El secreto CAPTCHA local se mantiene separado en `supabase/.env.example`; nunca lo agregues a Vercel.

Comandos disponibles:

- pnpm dev
- pnpm lint
- pnpm typecheck
- pnpm test
- pnpm build
- pnpm test:e2e
- pnpm test:e2e:local
- pnpm test:e2e:local:captcha-fail

`pnpm test:e2e` utiliza un build local. El helper `test:e2e:local` obtiene la clave publicable solo del estado de Supabase local, compila el sitio contra ese endpoint y oculta las claves CLI de su salida. Next.js carga `.env.local` mediante su mecanismo estándar; el helper no lo inspecciona ni modifica y entrega explícitamente las variables públicas de Supabase/Turnstile para que el test apunte a loopback.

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
