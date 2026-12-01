# Pruebas

El repositorio incluye pruebas unitarias, de interfaz y de PostgreSQL. Las pruebas que escriben datos usan cuentas y contenido ficticios en una instancia Supabase local aislada.

## Validaciones de aplicación

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

`pnpm test` ejecuta Vitest. `pnpm test:e2e` ejecuta Playwright contra la URL configurada; úsalo solo con un ambiente de prueba que controles.

## Pruebas con Supabase local

`pnpm test:e2e:local` y `pnpm test:e2e:local:captcha-fail` comprueban que los destinos de Auth/DB sean loopback antes de crear datos. Ejecuta solo estos helpers para los recorridos que requieren Auth, correo local, Storage o transacciones.

Para probar directamente la base, inicia una pila Supabase local aislada y ejecuta:

```bash
supabase test db
```

El workflow **Database checks** crea una base efímera desde las migraciones, genera tipos y ejecuta pgTAP. El workflow **Quality checks** ejecuta lint, typecheck, Vitest, build y un smoke público de Playwright.

## Límites

- No ejecutes pruebas de escritura contra Supabase Production o Preview conectado a Production.
- No uses documentos, conversaciones, tarjetas ni cuentas reales como fixtures.
- No cambies los helpers para aceptar destinos remotos.
- No interpretes una prueba local como verificación de integración remota.
- Registra en el pull request qué comandos ejecutaste y sus resultados.
