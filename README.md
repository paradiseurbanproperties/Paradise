# Paradise

Paradise se reconstruye como un marketplace de economía circular en español de México. El objetivo es facilitar la compra, venta, reutilización, restauración y reciclaje de artículos.

**Dale una segunda vida. Construye un mejor planeta.**

## Estado actual

Las Fases 00–12 están verificadas en el alcance documentado. Las Fases 13–17 siguen en progreso. La Fase 15 ya incluye un flujo local de cierre con confirmación, anonimización y limpieza retryable; las migraciones aún no se han aplicado a Production y Storage/Auth Admin no se han probado con llamadas reales. La Fase 14 muestra conteos en `/impacto` y `/cuenta/impacto`, sin factores científicos aprobados. Auth/correo de Production no se han verificado y no hay cobros reales. Consulta PROGRESO.txt para evidencia y tareas pendientes.

Las migraciones y documentos anteriores se conservan en archive/real-estate. No forman parte de la aplicación activa. Paradise Production (`fqrzfulabbjvcdusrvhu`) registra 66 migraciones circulares; el cierre de cuenta y los contadores agregados de detalle están desplegados como esquema, sin procesar usuarios ni eventos remotos. El último inventario MCP mostró 13 categorías, 2 perfiles, 1 publicación y cero transacciones/ofertas; no se leyeron datos personales ni se copiaron fixtures. Storage mantiene cuatro buckets y objetos legacy en `property-images`; su limpieza sigue pendiente. Consulta DEPLOYMENT y PROGRESO para SHA, Auth y smoke test.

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
