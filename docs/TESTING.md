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

## Cobertura progresiva

Se requieren pruebas de validación, autorización, RLS, almacenamiento privado, concurrencia e idempotencia, pagos simulados, prevención de doble conteo ambiental, accesibilidad, responsive y flujo E2E. Cada resultado se registrará en PROGRESO.txt con comando y conteo observados.
