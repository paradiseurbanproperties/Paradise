# Paradise Circular

Marketplace académico para dar una segunda vida a artículos mediante compra, venta, reutilización, restauración y reciclaje.

> **Dale una segunda vida. Construye un mejor planeta.**

La experiencia y la documentación están en español de México; los importes se expresan en MXN. Este repositorio conserva la aplicación inmobiliaria en una rama de respaldo separada. La aplicación activa de esta rama es Paradise Circular.

## Qué puedes hacer

### Como visitante

- Explorar la portada y sus categorías.
- Abrir el catálogo, buscar artículos y aplicar filtros cuando la conexión Supabase está configurada.
- Consultar políticas, términos, privacidad e información de impacto.
- Cambiar entre tema claro y oscuro; también se respeta la preferencia del sistema.

### Como usuario

1. Regístrate con correo y contraseña. El formulario solicita **confirmar la contraseña**.
2. Confirma el correo desde el mensaje de Auth. En desarrollo local, los mensajes se consultan en Mailpit.
3. Completa tu perfil y, en Production, puedes solicitar la verificación de identidad con nombre completo, fecha de nacimiento, domicilio e imagen de un documento. La solicitud requiere autorización expresa; los datos se muestran solo al personal de verificación con MFA y se eliminan tras la decisión según el plazo indicado. La demo local sigue aceptando únicamente el fixture ficticio.
4. Tras la aprobación, podrás administrar borradores, enviar publicaciones a revisión, buscar artículos, guardar favoritos y conversar desde las fichas.
5. Las ofertas aceptadas pueden crear una reserva y una operación. El flujo de pago es simulado y permite completar una demostración sin procesar dinero real.
6. Cuando la operación es elegible, comprador y vendedor pueden dejar reseñas. Las estadísticas ambientales distinguen actividad registrada de beneficios ambientales estimados.

Las rutas más usadas son `/`, `/publicaciones`, `/impacto`, `/registro`, `/iniciar-sesion`, `/cuenta`, `/cuenta/publicaciones`, `/cuenta/favoritos`, `/cuenta/mensajes` y `/cuenta/operaciones`. Algunas requieren sesión, correo confirmado, identidad aprobada o permisos administrativos con MFA.

### Como administrador

El área `/admin` reúne los módulos habilitados para administración: revisión de identidad, moderación de publicaciones y reportes, usuarios, transacciones simuladas, comisiones, sostenibilidad, reseñas, disputas, configuración y auditoría. La revisión de identidad muestra los datos declarados y la imagen solo a personal autorizado con MFA AAL2; cada lectura queda auditada. El acceso a acciones sensibles requiere el rol y nivel MFA correspondientes. No se debe crear un administrador de prueba en Production.

Consulta el [manual de usuario](docs/USER_GUIDE.md) y la [guía administrativa](docs/ADMIN_GUIDE.md) para los pasos detallados.

## Cómo está construida

Paradise es un monolito modular: Next.js presenta las rutas y compone módulos de dominio; las reglas sensibles se validan en servidor y PostgreSQL vuelve a aplicar autorización mediante restricciones, RPC y RLS.

| Ruta | Responsabilidad |
| --- | --- |
| `src/app/` | Páginas App Router, layouts, metadata y endpoints HTTP. Los grupos `(public)`, `(auth)`, `(account)` y `(admin)` organizan áreas por audiencia. |
| `src/features/` | Casos de uso y módulos de dominio: Auth, publicaciones, búsqueda, conversaciones, ofertas, operaciones, pagos, reseñas, sostenibilidad y administración. |
| `src/components/` | Navegación, formularios y componentes compartidos de interfaz. |
| `src/lib/` | Clientes Supabase, validación, seguridad y utilidades compartidas. |
| `src/styles/` | Tokens semánticos, temas y estilos globales del sistema visual. |
| `supabase/migrations/` | Historial SQL versionado para reconstruir el esquema y sus políticas. |
| `supabase/tests/` | Pruebas pgTAP de permisos, restricciones y reglas transaccionales. |
| `e2e/` | Recorridos Playwright con usuarios y datos ficticios. |
| `docs/` | Decisiones técnicas, operación y manuales temáticos. |
| `archive/real-estate/` | Material histórico de la versión inmobiliaria, fuera de la aplicación activa. |

### Piezas principales

- **Interfaz:** Next.js App Router, React, TypeScript estricto y Tailwind CSS. Los tokens centralizan colores y temas; DM Sans se usa para lectura e Instrument Serif para titulares editoriales.
- **Datos y autenticación:** Supabase PostgreSQL, Auth y Storage. Las migraciones describen el esquema; RLS limita las filas; Storage separa imágenes de contenido y archivos sensibles.
- **Validación:** Zod en límites de formularios y operaciones de servidor. El navegador no decide roles, importes, propiedad de artículos ni estado financiero.
- **Operaciones comerciales:** ofertas y reservas usan transiciones acotadas en la base; el precio, la moneda y la comisión se guardan como snapshot para conservar el historial.
- **Pagos:** proveedor académico simulado. La comisión inicial es 10%; se calcula con unidades menores enteras y reglas versionadas. No se cobran tarjetas, no se mueve dinero y no se ofrece escrow.
- **Impacto:** la plataforma puede contar operaciones y peso declarado elegible. No atribuye automáticamente CO₂, agua o residuos evitados; esos valores permanecen no disponibles hasta contar con factores y metodología aprobados.

Para detalles del modelo consulta [arquitectura](docs/ARCHITECTURE.md), [base de datos](docs/DATABASE.md), [API](docs/API.md), [pagos y comisiones](docs/PAYMENTS_AND_COMMISSIONS.md) e [impacto ambiental](docs/ENVIRONMENTAL_IMPACT.md).

## Ejecutar en desarrollo

### Requisitos

- Node.js compatible con `engines` en `package.json`.
- pnpm 12.19.0, indicado en `package.json` y `pnpm-lock.yaml`.
- Para recorridos integrales: Supabase local aislado y Docker/Podman compatible con Supabase CLI.

```bash
pnpm install --frozen-lockfile
cp .env.example .env.local
```

Configura `.env.local` con un proyecto Supabase **local o aislado de desarrollo**, nunca con producción. Las variables públicas necesarias son `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` y `NEXT_PUBLIC_HCAPTCHA_SITE_KEY`. La clave `SUPABASE_SERVICE_ROLE_KEY` es solo de servidor y no debe llevar prefijo `NEXT_PUBLIC_`, compartirse ni entrar en Git.

La configuración local de Supabase está en `supabase/config.jsonc`. Usa únicamente las claves de prueba indicadas para hCaptcha/Supabase local. No copies secretos de otros worktrees. Si no existe un backend local aislado operativo, la portada y las páginas estáticas pueden abrirse, pero las rutas que consultan Supabase pueden mostrar error de configuración o no cargar datos; no agregues datos falsos para disimularlo.

```bash
pnpm dev
```

Abre <http://localhost:3000>. Para datos reales de desarrollo, primero inicia y valida la instancia aislada con las instrucciones de [despliegue y ambientes](docs/DEPLOYMENT.md); preserva sus volúmenes y aplica migraciones de forma incremental. Mailpit recibe el correo de confirmación local.

## Comandos

```bash
pnpm lint                         # ESLint
pnpm typecheck                    # TypeScript sin emitir archivos
pnpm test                         # pruebas unitarias con Vitest
pnpm build                        # build de Next.js
pnpm test:e2e                     # Playwright contra el build configurado
pnpm test:e2e:local               # E2E usando Supabase/Auth/Mailpit en loopback
pnpm test:e2e:local:captcha-fail  # comprueba rechazo de CAPTCHA inválido en local
```

Los helpers `test:e2e:local` verifican que Supabase apunte a `127.0.0.1`, ocultan las claves generadas por la CLI y conservan el volumen. No cambies sus barreras para aceptar URLs remotas. Lee [pruebas](docs/TESTING.md) antes de correr pruebas con backend. La matriz y resultados específicos del rediseño están en `REDESIGN_PROGRESS.txt`.

## Diseño de producto

La dirección visual “Objetos con historia” usa fotografía editorial de reparación y reutilización, verde bosque, crema, salvia y tierra, con tipografía contrastada y componentes de bordes finos. Los tokens están centralizados; la fotografía de portada es conceptual y no representa una publicación real. Consulta [DESIGN.md](DESIGN.md) y [PRODUCT.md](PRODUCT.md).

El rediseño visual está aplicado a la portada, impacto, navegación pública, layouts de cuenta y administración, páginas legales y estilos del catálogo, ficha y perfil. La portada y varias páginas estáticas se verificaron con Playwright en distintos tamaños y temas. La revisión visual con datos de catálogo, una sesión real y una cuenta admin+AAL2 sigue pendiente: este worktree no tiene `.env.local`, y no se usó el stack de otra sesión porque consultaba tablas inmobiliarias. La pila aislada temporal no arrancó debido a `Disk quota exceeded` de Podman. El detalle actualizado está en `REDESIGN_PROGRESS.txt`.

El rediseño y el ajuste de sesión están integrados a `main`; Vercel Production `dpl_QEidsRYZfyjUp2L55Ng8Sy6wxMJO` está `READY` en el commit `dcbc495`. El alias vigente es [paradise-kappa-gray.vercel.app](https://paradise-kappa-gray.vercel.app/); portada, catálogo e inicio de sesión respondieron HTTP 200. Production usa el proyecto Supabase `fqrzfulabbjvcdusrvhu`. El Preview de la rama sigue sin Supabase y no debe conectarse a Production.

## Seguridad y límites de la demostración

- La demo local de identidad admite solo el fixture ficticio aprobado por hash. En Production, el flujo real requiere consentimiento y retiene el documento y los campos declarados el plazo descrito en el aviso de privacidad.
- Los documentos sensibles permanecen privados y se sirven mediante handlers autorizados y auditados.
- Los pagos y reembolsos son simulaciones. No introduzcas datos de tarjeta ni presentes un estado simulado como dinero recibido.
- Nunca ejecutes tests de escritura contra Production o Preview conectado a producción.
- No publiques una build a Production hasta completar las validaciones y revisar el resultado.
- Términos y aviso de privacidad son documentación académica y necesitan revisión profesional antes de operar comercialmente.

Lee [seguridad](docs/SECURITY.md), [privacidad](docs/PRIVACY.md) y [despliegue](docs/DEPLOYMENT.md) antes de configurar un ambiente compartido.

## Documentación y continuidad

- [Plan maestro](PLAN_MAESTRO.md): fases, dependencias y criterios de aceptación.
- [Progreso técnico](PROGRESO.txt): registro de continuidad de backend y servicios.
- [Progreso del rediseño](REDESIGN_PROGRESS.txt): capturas, cambios visuales, pruebas y bloqueos.
- [Changelog](CHANGELOG.md): cambios por bloque.
- [Decisiones de arquitectura](docs/DECISIONS.md).
- [Manual de usuario](docs/USER_GUIDE.md) y [manual de administración](docs/ADMIN_GUIDE.md).

Estado actual: Paradise Circular está implementado como aplicación con flujos locales documentados. Este rediseño no migra datos ni reconfigura Supabase/Vercel; el preview confirma el build y las rutas públicas estáticas, pero las rutas que consultan datos necesitan una conexión de desarrollo aislada.
