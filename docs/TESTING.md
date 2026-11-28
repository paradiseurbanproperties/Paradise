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

- Estado: migración fundacional escrita y suite pgTAP de 28 aserciones preparada en `supabase/tests/database/marketplace_foundation.test.sql`; todavía no se ha ejecutado. No se ha usado el MCP Supabase porque apunta al proyecto anterior.
- Cobertura redactada: RLS habilitado en las cinco tablas; lectura pública de perfiles y categorías activas; aislamiento de roles, preferencias y consentimientos; inserción/edición de perfiles propios; prohibición de mutaciones cruzadas; consentimiento append-only de servidor y timestamp generado en DB; trigger `updated_at`; catálogo de 13 categorías, índices y campos privados ausentes.
- Requerido en una base aislada: aplicar/resetear migraciones desde cero y correr `pnpm dlx supabase@3.4.0 test db`; corregir cualquier error de sintaxis, grants, RLS, trigger o fixtures. Estas expectativas aún no son resultados.
- CI local preparado en `.github/workflows/database.yml`: usa Supabase CLI 3.4.0 en GitHub-hosted Ubuntu, inicia la pila local, reconstruye migraciones/seed y ejecuta pgTAP sin credenciales o secretos Supabase. Python PyYAML aceptó su sintaxis; el workflow todavía no se ha ejecutado ni validado en GitHub.
- Storage aún no está creado; probar luego acceso privado, propietario, URLs firmadas y aislamiento de documentos antes de habilitar uploads.
- Limitación observada: no hay Docker-compatible runtime ni `psql` en PATH, por lo que esos casos siguen pendientes; no se presentan como aprobados.

## Cobertura progresiva

Se requieren pruebas de validación, autorización, RLS, almacenamiento privado, concurrencia e idempotencia, pagos simulados, prevención de doble conteo ambiental, accesibilidad, responsive y flujo E2E. Cada resultado se registrará en PROGRESO.txt con comando y conteo observados.
