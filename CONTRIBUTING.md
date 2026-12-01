# Contribuir

Esta guía explica cómo preparar un cambio, validarlo y documentarlo. Revisa también las instrucciones de seguridad en `AGENTS.md` antes de trabajar con Auth, datos o servicios externos.

## Preparar el entorno

Usa Node.js 20.9 o posterior, pnpm 12.19 y un proyecto Supabase aislado. Sigue [la guía de despliegue](docs/DEPLOYMENT.md) y no uses credenciales de Production para pruebas.

```bash
pnpm install --frozen-lockfile
cp .env.example .env.local
```

## Hacer un cambio

- Conserva la separación entre rutas, módulos de `src/features`, repositorios y utilidades compartidas
- Valida entradas y permisos en servidor; la interfaz no decide roles, importes ni propiedad
- Añade una migración incremental cuando cambie el esquema y regenera los tipos desde la base aislada
- Mantén accesibles los estados de carga, éxito, error y contenido vacío
- Actualiza la documentación temática cuando cambie una función o su contrato

## Validar

Ejecuta las comprobaciones relacionadas con el cambio:

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

Las pruebas con escritura y Auth deben ejecutarse solo contra Supabase local aislado y con datos ficticios. Consulta [pruebas](docs/TESTING.md) para los recorridos disponibles.

## Enviar cambios

Abre un pull request con el problema, la solución y las comprobaciones realizadas. No incluyas secretos, documentos reales ni datos personales. No uses `git push --force`.
