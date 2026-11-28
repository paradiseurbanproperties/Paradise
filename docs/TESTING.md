# Pruebas

## Línea base previa

Antes de la reconstrucción, el código anterior pasó pnpm lint, pnpm typecheck, 29 pruebas Vitest, build Next.js y 6 pruebas Playwright Chromium. Estas pruebas validaban el producto anterior, no Paradise Circular.

## Nueva suite

Las pruebas del marketplace se incorporarán junto con cada fase. Usar solo datos ficticios y Supabase aislado. Nunca conectar pruebas de escritura a Production o a una Preview que use claves de Production.

### Fase 03

- Vitest comprueba las preferencias admitidas y resuelve claro/oscuro/sistema.
- Playwright Chromium cambia los tres temas, emula cambios del tema del sistema y ejecuta axe-core con etiquetas WCAG seleccionadas en claro y oscuro.
- Playwright también verifica el salto de teclado al contenido, ausencia de overflow horizontal a 375 px y 404 para rutas antiguas.
- Resultado local el 2026-11-28: lint y typecheck sin errores; 5 pruebas unitarias; build Next.js genera `/` y `/_not-found`; 3/3 pruebas E2E pasan. axe-core no encontró violaciones WCAG seleccionadas en claro y oscuro. Esto no cubre dispositivos físicos ni lectores de pantalla.

Comandos existentes:

- pnpm lint
- pnpm typecheck
- pnpm test
- pnpm build
- pnpm test:e2e

### Fase 04 — base de datos y autorización

- Estado: migración fundacional escrita, sin ejecutar y sin pruebas SQL todavía. No se ha usado el MCP Supabase porque apunta al proyecto anterior.
- Requerido en una base aislada: aplicar/resetear migraciones desde cero; comprobar RLS y grants bajo `anon`, dos usuarios `authenticated` distintos y `service_role`; verificar que perfiles no permiten INSERT/UPDATE cruzado, preferencias no son visibles entre usuarios, roles/consentimientos no se escriben desde el cliente y categorías inactivas no aparecen; probar constraints e índices de username/categoría; comprobar `updated_at` y los valores default.
- Storage aún no está creado; probar luego acceso privado, propietario, URLs firmadas y aislamiento de documentos antes de habilitar uploads.
- Limitación observada: no hay Docker-compatible runtime ni `psql` en PATH, por lo que esos casos siguen pendientes; no se presentan como aprobados.

## Cobertura progresiva

Se requieren pruebas de validación, autorización, RLS, almacenamiento privado, concurrencia e idempotencia, pagos simulados, prevención de doble conteo ambiental, accesibilidad, responsive y flujo E2E. Cada resultado se registrará en PROGRESO.txt con comando y conteo observados.
