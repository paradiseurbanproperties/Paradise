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

- Estado: migraciones fundacional y de Storage, junto con las suites pgTAP, verificadas en la pila Supabase local. No se ha usado el MCP Supabase para escrituras porque apunta al proyecto anterior.
- Cobertura redactada: RLS habilitado en las cinco tablas; lectura pública de perfiles y categorías activas; aislamiento de roles, preferencias y consentimientos; inserción/edición de perfiles propios; prohibición de mutaciones cruzadas; consentimiento append-only de servidor y timestamp generado en DB; trigger `updated_at`; catálogo de 13 categorías, índices y campos privados ausentes.
- Comandos ejecutados el 2026-11-28: `supabase db reset` reconstruyó Postgres desde las migraciones y seed; `supabase test db` terminó con `Files=2, Tests=49, Result=PASS`. La prueba se ejecutó con `linked_project:null` en Podman rootless. En esta máquina se inició la pila con `logflare,vector` excluidos; CI usa el runtime Docker del runner.
- La primera ejecución detectó una construcción SQL no válida: un CTE que modificaba datos dentro de la expresión de una aserción. Se cambió por UPDATE bajo el rol autenticado y comprobación posterior del valor desde un rol con permiso de lectura. El segundo reset y la suite completa pasaron.
- CI local preparado en `.github/workflows/database.yml`: usa Supabase CLI 3.4.0 en GitHub-hosted Ubuntu, inicia la pila local, reconstruye migraciones/seed y ejecuta pgTAP sin credenciales o secretos Supabase. Python PyYAML aceptó su sintaxis; el workflow todavía no se ha ejecutado ni validado en GitHub.
- `storage_foundation.test.sql` verifica visibilidad y límites de tres buckets, policies, aislamiento de lectura y escritura por UID y ausencia de update/delete directo para documentos de identidad. Son fixtures de metadata SQL, no una carga binaria por HTTP; el MIME real, URLs firmadas y el servicio Storage quedan pendientes.
- Esta validación cubre las cinco tablas fundacionales, grants/RLS y policies de metadata de Storage. No valida migraciones remotas ni un proyecto aislado de Development.

## Cobertura progresiva

Se requieren pruebas de validación, autorización, RLS, almacenamiento privado, concurrencia e idempotencia, pagos simulados, prevención de doble conteo ambiental, accesibilidad, responsive y flujo E2E. Cada resultado se registrará en PROGRESO.txt con comando y conteo observados.
