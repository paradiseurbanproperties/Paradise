# Paradise

Paradise se reconstruye como un marketplace de economía circular en español de México. El objetivo es facilitar la compra, venta, reutilización, restauración y reciclaje de artículos.

**Dale una segunda vida. Construye un mejor planeta.**

## Estado actual

Las Fases 00–12 están verificadas en el alcance documentado. La Fase 13 sigue en progreso: dashboard, cuentas, bitácora, permisos granulares, finanzas administrativas y configuración auditada de categorías están implementados y verificados en localhost. Las migraciones financieras y de categorías están aplicadas a Production. La regresión local de este bloque pasó 19 pgTAP/888 checks, 25 Vitest/112 pruebas, lint/typecheck, build de 34 rutas y E2E 1/1. No hay cobros reales. Consulta PROGRESO.txt para evidencia y PLAN_MAESTRO.md para las puertas de fase.

Las migraciones y documentos anteriores se conservan en archive/real-estate. No forman parte de la aplicación activa. Paradise Production (`fqrzfulabbjvcdusrvhu`) tiene 37/37 tablas públicas con RLS y 45 migraciones circulares aplicadas, coincidentes por nombre con localhost. Conserva 13 categorías, una regla de comisión al 10%, la marca pública Paradise y el eslogan configurado, sin correo de contacto publicado; no hay usuarios Auth, perfiles, publicaciones o transacciones. No se copiaron filas de negocio porque las bases local y remota estaban vacías en esos módulos. Storage mantiene cuatro buckets y 18 objetos privados legacy en `property-images`; su limpieza sigue pendiente. Vercel y GitHub no se han cambiado ni desplegado.

## Stack

- Next.js App Router, React y TypeScript estricto.
- Tailwind CSS, tokens semánticos y preferencia de tema.
- Supabase PostgreSQL, Auth y Storage; la pila local se usa para pruebas y el esquema PostgreSQL activo de Production corresponde a Paradise Circular. Auth/SMTP/CAPTCHA y Storage remoto aún no están configurados/verificados para la aplicación nueva.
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
