# Instrucciones del repositorio

Estas reglas orientan cambios de código y documentación en Paradise Circular.

## Antes de editar

1. Lee `README.md` y la guía del área que vas a modificar.
2. Revisa `git status`, la rama actual y los últimos commits. Conserva los cambios preexistentes.
3. Comprueba el comportamiento en el código antes de describirlo como disponible o verificado.
4. Para cambios de Next.js, consulta la guía correspondiente en `node_modules/next/dist/docs/`.

## Arquitectura

- Usa Next.js App Router, React, TypeScript estricto, Tailwind CSS, Supabase, Zod y pnpm.
- Mantén los módulos de producto en `src/features`; deja la autorización, validación y reglas financieras en servidor.
- Encapsula consultas en repositorios y aplica RLS en tablas expuestas.
- Mantén los tipos generados en sincronía con las migraciones.
- No añadas dependencias si el código existente resuelve la necesidad.

## Seguridad y datos

- Nunca expongas secretos, claves de servicio, mensajes privados ni documentos de identidad en cliente, logs, pruebas o commits.
- No derives roles desde metadata editable del navegador. Valida permisos en servidor y vuelve a aplicarlos en la base de datos.
- No ejecutes pruebas con escritura contra Production o Preview conectado a Production.
- Usa cuentas y documentos ficticios en pruebas. La demostración de identidad acepta solo el fixture aprobado y el backend loopback.
- Los pagos son simulados; no recolectes datos de tarjeta ni describas el ledger como dinero recibido.
- No inventes factores ambientales ni beneficios evitados.
- No hagas reset de bases compartidas, force push ni borrados remotos.

## Cambios y validación

- Agrupa cambios relacionados y ejecuta las comprobaciones que correspondan: lint, typecheck, pruebas focales, build o validaciones de base.
- Las pruebas con escritura deben apuntar a `127.0.0.1`, comprobado por el helper existente.
- Después de un cambio sustancial, actualiza `CHANGELOG.md` y las guías afectadas. No mantengas bitácoras de sesión ni planes de fases en el repositorio público.
- Antes de un commit, revisa `git diff`, `git status` y `git diff --check`.
- El propietario autorizó publicar bloques verificados en `main`. Comprueba el SHA remoto antes de cada push y usa solo fast-forward. Revisa el estado inicial de Vercel después del push; no es necesario esperar a `READY`.
