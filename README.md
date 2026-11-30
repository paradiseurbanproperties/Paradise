# Paradise

Paradise se reconstruye como un marketplace de economía circular en español de México. El objetivo es facilitar la compra, venta, reutilización, restauración y reciclaje de artículos.

**Dale una segunda vida. Construye un mejor planeta.**

## Estado actual

Las Fases 00–12 están verificadas en el alcance documentado. La Fase 13 sigue en progreso: administración de cuentas, permisos, finanzas, catálogo, identidad pública, límites de imágenes y catálogo ambiental auditado están implementados. El catálogo ambiental requiere admin+AAL2 y una segunda persona revisora; no tiene factores precargados ni calcula métricas. Auth y correo de Production no se han verificado. No hay cobros reales. Consulta PROGRESO.txt para evidencia y PLAN_MAESTRO.md para las puertas de fase.

Las migraciones y documentos anteriores se conservan en archive/real-estate. No forman parte de la aplicación activa. Paradise Production (`fqrzfulabbjvcdusrvhu`) registra 48 migraciones circulares; la migración `environmental_factor_catalog` añadió cinco tablas privadas con RLS, sin grants directos y vacías. El proyecto conserva 13 categorías, una regla de comisión al 10% y la marca Paradise; no hay usuarios Auth ni publicaciones o transacciones de negocio. No se copiaron fixtures. Storage mantiene cuatro buckets y 18 objetos privados legacy en `property-images`; su limpieza sigue pendiente. Consulta DEPLOYMENT y PROGRESO para el SHA desplegado, el estado de Auth y el smoke test limitado por Vercel SSO.

## Stack

- Next.js App Router, React y TypeScript estricto.
- Tailwind CSS, tokens semánticos y preferencia de tema.
- Supabase PostgreSQL, Auth y Storage; la pila local se usa para pruebas y el esquema PostgreSQL activo de Production corresponde a Paradise Circular. La aplicación usa hCaptcha; la Secret Key/proveedor de Auth, SMTP y las policies de Storage remotas aún no se han verificado para esta aplicación.
- pnpm, Vitest y Playwright.

Las versiones y scripts exactos están en package.json y pnpm-lock.yaml. El entorno auditado usa Node 26.13.1 y pnpm 12.19.0.

## Desarrollo local

1. Instala Node y pnpm compatibles con el repositorio.
2. Instala dependencias con pnpm install --frozen-lockfile.
3. No conectes `.env.local` a Production. El registro local requiere la pila Supabase loopback y las claves oficiales de prueba de hCaptcha.
4. Para pruebas integrales, inicia la pila local con el secreto dummy oficial de hCaptcha y ejecuta `pnpm test:e2e:local`. `pnpm test:e2e:local:captcha-fail` comprueba el rechazo de un token falso; ambos comandos conservan los datos de la base local.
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

`pnpm test:e2e` utiliza un build local. El helper `test:e2e:local` obtiene la clave publicable solo del estado de Supabase local, compila el sitio contra ese endpoint y oculta las claves CLI de su salida. Next.js carga `.env.local` mediante su mecanismo estándar; el helper no lo inspecciona ni modifica y entrega explícitamente las variables públicas de Supabase/hCaptcha para que el test apunte a loopback.

## Estructura

- src/app: rutas y composición Next.js.
- src/features: módulos de negocio, que se incorporan por fase.
- src/components: componentes compartidos.
- src/lib: integraciones y seguridad.
- supabase/migrations: migraciones nuevas y reproducibles aplicadas localmente antes de cualquier cambio remoto autorizado.
- docs: arquitectura, operación, seguridad, privacidad y guías.
- archive/real-estate: documentación y migraciones históricas, fuera de las rutas activas.

## Seguridad y operación

Usa solamente datos ficticios. No incluyas documentos reales de identidad ni información financiera. Las comisiones parten de una regla de diseño del 10%, pero no hay cobros reales. El propietario autorizó publicar cada bloque verificado por fast-forward en `main` y aplicar migraciones incrementales al mismo Supabase; no repitas el reset. La configuración hCaptcha/SMTP de Auth, el smoke test autenticado de producción y la revisión legal siguen pendientes.

## Contribución

Trabaja en `rebuild/paradise-circular`. Actualiza PROGRESO.txt, CHANGELOG.md y la documentación temática. Publica cada bloque verificado por fast-forward a `main` según la autorización del propietario y comprueba el deployment automático de Vercel.
