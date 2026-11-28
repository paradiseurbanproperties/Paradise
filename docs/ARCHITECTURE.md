# Arquitectura

## Dirección

Paradise se construirá como un monolito modular con Next.js App Router, React, TypeScript y Supabase. Las rutas componen módulos, los casos de uso viven en src/features, los repositorios encapsulan consultas y las utilidades compartidas residen en src/lib.

## Estado

Fase 02 contiene el shell de la aplicación y la configuración reutilizable. Catálogo, autenticación, autorización de negocio, operaciones comerciales y paneles están pendientes. La arquitectura de módulos se desarrollará por fase y no se simula con datos falsos.

## Límites

- UI: src/app y src/components; formularios accesibles con estados explícitos.
- Negocio: módulos independientes en src/features.
- Datos: repositorios server-side y migraciones reproducibles.
- Seguridad: autorización en servidor y RLS como segunda barrera.
- Integraciones externas: adaptadores en src/lib con secretos exclusivamente server-side.

## Decisiones

Se conserva el monolito, pnpm y el App Router. La aplicación nueva utilizará un proyecto Supabase aislado. El detalle está en docs/DECISIONS.md y PROGRESO.txt.
