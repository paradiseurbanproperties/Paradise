# Paradise

Paradise se reconstruye como un marketplace de economía circular en español de México. El objetivo es facilitar la compra, venta, reutilización, restauración y reciclaje de artículos.

**Dale una segunda vida. Construye un mejor planeta.**

## Estado actual

Las Fases 00–12 están verificadas en el alcance documentado. La Fase 13 sigue en progreso: dashboard agregado, directorio, cambios de cuenta, bitácora y alcances administrativos para cuentas, verificación y moderación están implementados; el esquema está aplicado en Production. PgTAP local pasó 17 archivos/794 checks; Vitest 22 archivos/103 pruebas; lint, typecheck y build de 31 rutas pasan. El E2E local de alta/MFA y permisos pasó 1, con el escenario CAPTCHA Always-fail omitido intencionalmente en esa corrida. Siguen pendientes finanzas administrativas detalladas, configuración versionada y exportación CSV. No hay cobros reales. Consulta PROGRESO.txt para la evidencia y PLAN_MAESTRO.md para las puertas de fase.

Las migraciones y documentos anteriores se conservan en archive/real-estate. No forman parte de la aplicación activa. Paradise Production (`fqrzfulabbjvcdusrvhu`) tiene 37 tablas públicas con RLS y 38 versiones de migración alineadas con localhost. El remoto conserva 13 categorías y una regla de comisión, pero cero usuarios Auth y perfiles de negocio; no se cargaron fixtures. Storage conserva cuatro buckets y 18 objetos privados legacy en `property-images`; su limpieza sigue pendiente. Vercel y GitHub no se han cambiado ni desplegado.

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
