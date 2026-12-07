<p align="center">
  <img src="public/icons/favicon.svg" alt="" width="112" height="112">
</p>

<h1 align="center">Paradise Circular</h1>

<p align="center">
  Marketplace académico en español para México: encuentra, vende, reutiliza y dona artículos, con mayoreo, mensajería y seguimiento de operaciones.
</p>

<p align="center">
  <a href="https://github.com/paradiseurbanproperties/Paradise/actions/workflows/quality.yml">
    <img alt="Quality checks" src="https://github.com/paradiseurbanproperties/Paradise/actions/workflows/quality.yml/badge.svg?branch=main">
  </a>
  <a href="https://github.com/paradiseurbanproperties/Paradise/actions/workflows/database.yml">
    <img alt="Database checks" src="https://github.com/paradiseurbanproperties/Paradise/actions/workflows/database.yml/badge.svg?branch=main">
  </a>
  <img alt="Next.js 16" src="https://img.shields.io/badge/Next.js-16-black?logo=next.js">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white">
  <img alt="Supabase" src="https://img.shields.io/badge/Supabase-Postgres%20%7C%20Auth%20%7C%20Storage-3FCF8E?logo=supabase&logoColor=white">
</p>

Paradise Circular reúne búsqueda, publicaciones, mensajes y operaciones en una sola experiencia. Está pensado para México: el contenido está en español y los importes se muestran en pesos mexicanos.

## Alcance del proyecto

La versión académica implementa los flujos principales de un marketplace: cuentas, publicaciones, catálogo, favoritos, mensajería, ofertas, operaciones, reseñas y herramientas administrativas. La interfaz funciona en escritorio y móvil, con modo claro y oscuro.

Los pagos y reembolsos registran estados internos; Paradise no cobra ni transfiere dinero. Las carteras muestran saldos internos de ventas completadas y las solicitudes de retiro no envían dinero. Las métricas ambientales muestran actividad registrada; el peso orgánico procede de cantidades declaradas en donaciones recibidas y no equivale a residuos o emisiones evitados. Los términos y el aviso de privacidad requieren revisión profesional antes de cualquier operación comercial.

## Funciones

- **Explorar**: búsqueda y filtros del catálogo, ubicación aproximada opcional y fichas públicas de artículos
- **Publicar**: administrar artículos, imágenes, borradores y solicitudes de revisión
- **Conversar**: contactar a vendedores, enviar ofertas y recibir notificaciones privadas
- **Completar operaciones**: confirmar compra protegida, coordinar entrega, resolver reclamaciones y registrar reseñas verificadas
- **Consultar la cartera**: ver saldos internos de ventas completadas y registrar o cancelar solicitudes de retiro, sin transferencias bancarias
- **Comprar al mayoreo**: consultar publicaciones con precios preferenciales por cantidad y solicitar una cotización privada al vendedor
- **Donar recursos**: ofrecer productos y materiales a instituciones aprobadas y confirmar entregas desde la cuenta
- **Ubicar artículos**: elegir una zona aproximada en el mapa al preparar una publicación; las fichas anteriores indican el punto de referencia compartido en CDMX
- **Administrar**: revisar publicaciones, reportes, verificaciones y operaciones; gestionar categorías, comisiones y permisos
- **Proteger cuentas y datos**: sesión persistente, verificación por correo, autenticación multifactor para acciones administrativas y políticas de acceso en servidor y base de datos

## Arquitectura

```mermaid
flowchart LR
    browser[Navegador] --> app[Next.js App Router]
    app --> features[ Módulos de producto ]
    features --> server[Validación y autorización en servidor]
    server --> auth[Supabase Auth]
    server --> db[PostgreSQL con RLS y RPC]
    server --> storage[Supabase Storage]
```

La interfaz compone módulos de `src/features`. Los repositorios encapsulan consultas; PostgreSQL y Row Level Security (RLS) aplican permisos junto con los controles del servidor.

## Stack

| Capa | Tecnología |
| --- | --- |
| Aplicación | Next.js 16, React 19, TypeScript y Tailwind CSS 4 |
| Datos y cuentas | Supabase PostgreSQL, Auth y Storage |
| Validación | Zod |
| Pruebas | Vitest, Playwright y pgTAP |
| Despliegue | GitHub Actions y Vercel |
| Gestor | pnpm 12.19 |

## Desarrollo

Necesitas Node.js 20.9 o posterior, pnpm 12.19 y un proyecto Supabase aislado para desarrollo. No conectes pruebas con escritura a Production.

```bash
pnpm install --frozen-lockfile
cp .env.example .env.local
```

Completa `.env.local` con las credenciales de tu entorno aislado. Mantén `SUPABASE_SERVICE_ROLE_KEY` solo en el servidor y nunca subas secretos a Git.

```bash
pnpm dev
```

Abre `http://localhost:3000`. Consulta [desarrollo y despliegue](docs/DEPLOYMENT.md) para configurar Supabase, Auth y Vercel.

## Comprobaciones

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

Para las pruebas de base de datos y los recorridos con Auth, usa exclusivamente la pila Supabase local aislada. Consulta [pruebas](docs/TESTING.md) antes de ejecutarlos.

## Documentación

| Necesitas | Guía |
| --- | --- |
| Usar el marketplace | [Guía de usuario](docs/USER_GUIDE.md) |
| Administrar Paradise | [Guía administrativa](docs/ADMIN_GUIDE.md) |
| Entender los módulos | [Arquitectura](docs/ARCHITECTURE.md) |
| Consultar interfaces y rutas | [API](docs/API.md) |
| Entender tablas y migraciones | [Base de datos](docs/DATABASE.md) |
| Preparar desarrollo o Vercel | [Despliegue](docs/DEPLOYMENT.md) |
| Revisar seguridad y privacidad | [Seguridad](docs/SECURITY.md) · [Privacidad](docs/PRIVACY.md) |
| Revisar pagos e impacto | [Pagos](docs/PAYMENTS_AND_COMMISSIONS.md) · [Impacto ambiental](docs/ENVIRONMENTAL_IMPACT.md) |
| Consultar reglas de publicación | [Política de publicaciones](docs/LISTING_POLICY.md) |
| Contribuir | [Guía de contribución](CONTRIBUTING.md) |
| Consultar el propósito y estilo visual | [Producto](PRODUCT.md) · [Diseño](DESIGN.md) |

## Licencia

Este repositorio no declara una licencia de uso. Consulta al titular antes de reutilizar o distribuir el código.
