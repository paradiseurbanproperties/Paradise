# Paradise Circular — instrucciones para agentes

## Al retomar el trabajo

1. Lee PROGRESO.txt y continúa desde su siguiente tarea exacta.
2. Lee PLAN_MAESTRO.md y README.md; luego las secciones temáticas necesarias de docs/.
3. Revisa git status, rama, commits recientes y archivos modificados antes de editar.
4. Distingue lo verificado en esta sesión de lo reportado por el propietario. No inventes estado de servicios.
5. Respeta las fases y sus puertas de salida. No implementes una fase dependiente con fallos críticos pendientes.

## Ritmo de entrega académica — prioridad del propietario (2026-11-30)

- Conserva el alcance funcional previsto: el usuario quiere que Paradise funcione completo. No recortes módulos ni fases por la urgencia.
- Durante la implementación, prueba solo el comportamiento modificado y sus dependencias directas. Ejecuta lint, typecheck, build, pgTAP y E2E completos cuando el cambio lo justifique o en la verificación integral final; no repitas todas las suites después de cada ajuste pequeño.
- Para cambios de documentación o tests aislados, revisa el diff y ejecuta solo la comprobación pertinente. Para cambios de UI, comprueba el flujo afectado; para cambios de SQL, comprueba la migración y los permisos afectados. Registra con precisión qué se probó y qué queda pendiente.
- Investiga y corrige defectos de seguridad concretos que puedan exponer datos, permitir operaciones no autorizadas o romper el flujo. No conviertas cada aviso del advisor ni cada riesgo hipotético en una auditoría exhaustiva que bloquee el avance funcional.
- Conserva los controles básicos ya implementados: secretos fuera del cliente y Git, permisos de servidor/RLS para datos privados, pagos y documentos solo ficticios, pruebas con escritura solo en localhost y migraciones incrementales sin borrados remotos.
- Agrupa tareas relacionadas en bloques funcionales más amplios para reducir compilaciones, documentación y deployments repetidos; publica cada bloque verificado según la autorización vigente.

## Dominio y arquitectura

- Paradise es un marketplace de economía circular en español de México, con MXN y zona horaria de presentación configurable.
- Usa Next.js App Router, React, TypeScript estricto, Tailwind, Supabase, Zod y pnpm; verifica package.json y pnpm-lock.yaml antes de cambiar versiones.
- Mantén un monolito modular. La UI compone casos de uso en src/features; validación, autorización y reglas de negocio viven en servidor; repositorios encapsulan acceso a datos.
- Cada artículo y metadata de imágenes viven en PostgreSQL. Binarios van a Supabase Storage según sus políticas. Documentos privados nunca viven en buckets públicos.
- El alta de Auth crea perfil, preferencias, rol base `user` y consentimientos versionados mediante trigger DB; nunca derive roles desde metadata del cliente.
- Auth local usa hCaptcha nativo de Supabase Auth y correo de confirmación en Mailpit. Las claves oficiales de prueba solo se aceptan en el helper E2E con endpoint loopback; Auth local valida el passcode. La configuración real de hCaptcha/SMTP de Production sigue sin comprobarse.
- No habilites operaciones comerciales solo porque el usuario inició sesión: exige correo confirmado y, desde la Fase 06, identidad aprobada y cuenta activa.
- Un usuario puede comprar y vender con la misma cuenta. Rol, estado de verificación y estado de cuenta son conceptos distintos.
- Antes de escribir código Next.js, lee la guía pertinente en node_modules/next/dist/docs/. Respeta las convenciones de la versión instalada.
- No instales dependencias si no son necesarias. Conserva un solo gestor y lockfile pnpm.

## Seguridad, privacidad y finanzas

- El propietario confirmó y completó el 2026-11-29 un reset único del esquema de aplicación del Supabase existente `fqrzfulabbjvcdusrvhu` y autorizó aplicar ahí migraciones locales validadas. El historial actual tiene 48 migraciones. No repitas reset ni uses `DROP`, `TRUNCATE` o borres usuarios/Storage sin autorización específica.
- En el corte del 2026-11-29, el esquema circular quedó aplicado y el conteo remoto de `auth.users` pasó de 7 a 0; confirma siempre el estado observado, no infieras el comportamiento de otros resets. Storage conservó `property-images` con 18 objetos. No borres estos objetos/buckets mediante SQL directo.
- Nunca expongas service_role ni secretos en el navegador, NEXT_PUBLIC, logs, tests, documentación o commits.
- El flujo de verificación de Fase 06 solo puede procesar `public/demo/verificacion-ficticia.png` por SHA-256 exacto. El modo demo requiere backend loopback y flag explícito; se apaga en `PARADISE_DEPLOYMENT_ENV=production` y en Vercel. No agregar uploads reales sin autorización independiente y revisión de privacidad.
- `identity-documents` no tiene policy Storage cliente para lectura/carga. Usa únicamente los handlers server-only de verificación, que validan rol admin+AAL2, auditan el acceso y responden `no-store`.
- `SUPABASE_SERVICE_ROLE_KEY` solo va a servidor; las pruebas E2E solo lo aceptan cuando el helper comprueba que el Supabase URL es el loopback local.
- Las migraciones `20261129011735`, `20261129014122` y `20261129015503` están aplicadas al stack local. No las edites; crea una nueva con CLI. No reinicies con reset: preserva el volumen local.
- Valida entradas y permisos en servidor; activa RLS en tablas expuestas y aplica mínimo privilegio a Storage, funciones y roles.
- No confíes en roles, importes, estados de pago o propiedad enviados por el navegador.
- Usa solo identificaciones ficticias marcadas como demostración. No uses OCR, biometría ni documentos reales sin autorización independiente.
- Pagos académicos siempre simulados. No recolectes tarjetas ni afirmes que dinero simulado se recibió. No actives cobros reales sin autorización específica.
- No inventes factores ambientales. Métricas sin fuente metodológica se muestran como no disponibles o estimadas con incertidumbre.
- Auditoría minimizada: nunca registrar secretos, documentos o mensajes privados íntegros.

## Git, respaldos y servicios remotos

- La rama de trabajo local es rebuild/paradise-circular; la versión previa está en backup/paradise-inmobiliaria-2026-11-28 y en el archivo local descrito en PROGRESO.txt.
- No uses git reset --hard, git clean destructivo ni force push. No sobrescribas cambios locales ajenos.
- No elimines recursos remotos ni generes costos sin autorización específica. El propietario autorizó reutilizar el Supabase `fqrzfulabbjvcdusrvhu`, reemplazar el esquema inmobiliario con el local y aplicar migraciones incrementales verificadas; no repitas el reset inicial.
- El propietario requiere publicar cada bloque funcional verificado mediante fast-forward a `origin/main`. Antes de cada push revisa el SHA remoto; nunca uses force push. El push puede iniciar el deployment automático de Vercel conectado; inspecciona y registra su estado real.
- El propietario autorizó migraciones incrementales verificadas en el mismo Supabase `fqrzfulabbjvcdusrvhu`. Verifica ref e historial antes de aplicar cada una. Nunca ejecutes pruebas con escritura contra Preview conectado a Production. Pagos reales y borrados remotos de Auth/Storage requieren autorización específica.
- MCP instalado no significa conectado ni autorizado: inspecciona herramientas, project_ref, permisos y resultados de cada llamada.
- No afirmes que Vercel, GitHub, Auth, correo, backups o despliegues funcionan sin comprobarlo.
- `pnpm test:e2e:local` y `pnpm test:e2e:local:captcha-fail` solo deben apuntar al endpoint `127.0.0.1` comprobado por el script; no cambies esos controles para aceptar destinos remotos.

## Documentación y calidad

- Después de cada bloque sustancial actualiza PROGRESO.txt, CHANGELOG.md y la documentación temática afectada.
- Registra estado, archivos, pruebas ejecutadas, errores y correcciones, dependencias externas, migraciones y siguiente tarea.
- Estados permitidos: PENDIENTE, EN PROGRESO, BLOQUEADO, IMPLEMENTADO y VERIFICADO. Una pantalla sin flujo probado no es VERIFICADO.
- Antes del commit, revisa el diff, git status y git diff --check. Ejecuta las pruebas pertinentes según el ritmo de entrega académica; no ocultes fallos ni llames VERIFICADO a un flujo sin prueba suficiente.
- No afirmes que una integración real funciona si solo se probó con mocks.


<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
