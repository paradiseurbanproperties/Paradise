# Paradise

Paradise se reconstruye como un marketplace de economía circular en español de México. El objetivo es facilitar la compra, venta, reutilización, restauración y reciclaje de artículos.

**Dale una segunda vida. Construye un mejor planeta.**

## Estado actual

Las Fases 00–09 están verificadas localmente. El esquema remoto tiene las 22 migraciones circulares hasta la mensajería y avisos; la Fase 10 (ofertas, reservas y transacciones) sigue en diseño/implementación. La geolocalización por radio es opt-in y no persiste coordenadas. Consulta PROGRESO.txt para evidencia y PLAN_MAESTRO.md para las puertas de fase.

Las migraciones y documentos anteriores se conservan en archive/real-estate. No forman parte de la aplicación activa. El Supabase Paradise (`fqrzfulabbjvcdusrvhu`) ya tiene las 22 migraciones circulares locales, sin tablas inmobiliarias y con RLS en sus 23 tablas públicas. Auth muestra 0 usuarios; el Storage antiguo aún conserva 18 objetos privados. Vercel y GitHub no se han cambiado ni desplegado.

## Stack

- Next.js App Router, React y TypeScript estricto.
- Tailwind CSS, tokens semánticos y preferencia de tema.
- Supabase PostgreSQL, Auth y Storage, validados localmente; el destino de la base principal es el proyecto Paradise existente.
- pnpm, Vitest y Playwright.

Las versiones y scripts exactos están en package.json y pnpm-lock.yaml. El entorno auditado usa Node 26.13.1 y pnpm 12.19.0.

## Desarrollo local

1. Instala Node y pnpm compatibles con el repositorio.
2. Instala dependencias con pnpm install --frozen-lockfile.
3. No conectes `.env.local` a Production. El registro local requiere la pila Supabase loopback y una clave pública de Turnstile de prueba.
4. Para pruebas integrales, inicia la pila local con el secreto dummy oficial de Turnstile y ejecuta `pnpm test:e2e:local`. `pnpm test:e2e:local:captcha-fail` cambia la configuración CAPTCHA local de Auth y la restaura al terminar; ambos comandos conservan los datos de la base local.
5. `.env.local` debe permanecer apuntando a localhost. Production y Preview requieren variables y CAPTCHA/SMTP configurados por ambiente; nunca agregues secretos a Git o variables `NEXT_PUBLIC_`.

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
- supabase/migrations: migraciones nuevas y reproducibles aplicadas localmente antes de cualquier cambio remoto autorizado.
- docs: arquitectura, operación, seguridad, privacidad y guías.
- archive/real-estate: documentación y migraciones históricas, fuera de las rutas activas.

## Seguridad y operación

Usa solamente datos ficticios. No incluyas documentos reales de identidad ni información financiera. Las comisiones parten de una regla de diseño del 10%, pero no hay cobros reales. El reset puntual de Supabase fue autorizado; el despliegue de Vercel y el push a GitHub siguen sin autorización. La revisión legal de las políticas está pendiente antes de operar comercialmente.

## Contribución

Trabaja en rebuild/paradise-circular. Actualiza PROGRESO.txt, CHANGELOG.md y la documentación temática. No hagas push a GitHub ni despliegues sin autorización explícita.
