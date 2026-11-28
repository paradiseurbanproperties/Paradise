# Arquitectura

## Dirección

Paradise se construirá como un monolito modular con Next.js App Router, React, TypeScript y Supabase. Las rutas componen módulos, los casos de uso viven en src/features, los repositorios encapsulan consultas y las utilidades compartidas residen en src/lib.

## Estado

Fase 03 establece el shell público y layouts base por audiencia en route groups `(public)`, `(auth)`, `(account)` y `(admin)`. Los tokens semánticos viven en `src/styles/tokens.css`; `data-theme` controla colores y `data-theme-preference` conserva la preferencia del usuario (`system`, `light` o `dark`). La portada explica el propósito y el estado del proyecto; no ofrece catálogo ni operaciones. Lint, typecheck, 5 unitarias, build y 3 E2E pasan; axe no encontró violaciones WCAG seleccionadas en ambos temas.

Catálogo, autenticación, autorización de negocio, operaciones comerciales y paneles siguen pendientes. Los layouts de autenticación, cuenta y administración son marcos vacíos hasta que existan funciones verificadas. No se simulan datos ni acciones.

## Límites

- UI: src/app y src/components; formularios accesibles con estados explícitos.
- Presentación: route groups separan el shell público de las áreas de acceso, cuenta y administración sin cambiar las URLs.
- Identidad visual: componentes consumen tokens semánticos; la paleta se modifica en un único archivo de tokens.
- Negocio: módulos independientes en src/features.
- Datos: repositorios server-side y migraciones reproducibles.
- Seguridad: autorización en servidor y RLS como segunda barrera.
- Integraciones externas: adaptadores en src/lib con secretos exclusivamente server-side.

## Decisiones

Se conserva el monolito, pnpm y el App Router. La aplicación nueva utilizará un proyecto Supabase aislado. El detalle está en docs/DECISIONS.md y PROGRESO.txt.
