# Arquitectura

## Dirección

Paradise se construirá como un monolito modular con Next.js App Router, React, TypeScript y Supabase. Las rutas componen módulos, los casos de uso viven en src/features, los repositorios encapsulan consultas y las utilidades compartidas residen en src/lib.

## Estado

Fase 03 establece el shell público y layouts por audiencia en `(public)`, `(auth)`, `(account)` y `(admin)`. Los tokens semánticos viven en `src/styles/tokens.css`; `data-theme` controla colores y `data-theme-preference` conserva `system`, `light` o `dark`.

Fase 05 añade los flujos Auth en `src/features/auth`: acciones de servidor Zod, persistencia SSR de cookies, Proxy de sesión con `getClaims`, callback PKCE y perfil público/privado limitado. El trigger de base crea perfil, rol base y consentimientos versionados sin leer roles de metadata. Las páginas de cuenta permiten editar el perfil y cambiar contraseña. La identidad comercial sigue bloqueada hasta implementar la verificación de Fase 06. No hay catálogo ni transacciones.

El registro, login y recuperación usan hCaptcha nativo de Supabase Auth; la aplicación envía el token una sola vez a la operación correspondiente. Registro, login, recuperación y rechazo de CAPTCHA falso pasaron E2E contra Auth local con la respuesta oficial de prueba. El secreto/configuración del proveedor remoto y SMTP Production siguen sin verificarse.

Fase 13 añade el módulo `src/features/sustainability` y la ruta `/admin/sostenibilidad`. La Server Component lee un DTO validado con Zod; Server Actions proponen/revisan factores mediante RPC de PostgreSQL. El catálogo distingue autor y revisor, mantiene versiones y auditoría, pero no alimenta cálculos ni muestra métricas sin fuentes verificadas.

Fase 07 incorpora `src/features/listings`: esquemas Zod, Server Actions, repositorios server-only, procesamiento de imágenes y formularios del área de cuenta. El Route Handler de fotos valida origen, sesión, propiedad y estado editable; Sharp decodifica y reescribe JPEG/PNG/WebP como WebP sin metadata antes de Storage. La página de moderación compone un DTO del repositorio; administradores AAL2 reciben URLs firmadas por cinco minutos y la Server Action vuelve a comprobar el permiso en la RPC. La política versionada se registra mediante una Server Action y una RPC de privilegio mínimo; un trigger impide enviar a revisión sin la aceptación vigente. El dueño puede duplicar un artículo como borrador, ver su preview privada y consultar el historial de precio. El cliente no escribe directamente en Storage, metadata de imagen o aceptaciones.

Fase 07 quedó verificada únicamente en Supabase local. Fase 08 añade `src/features/search` y `src/features/favorites`: esquemas Zod, repositorios server-only, vista pública con `security_invoker`, búsqueda española indexada, filtros/paginación, tarjetas, ficha y favoritos privados. El rango de fecha usa `created_at` con límites del día local convertidos a UTC; la zona horaria inicial se centraliza en `src/config/locale.ts`. La consulta usa RLS; las fotos se entregan mediante URLs firmadas de cinco minutos emitidas por el servidor y la vista solo expone datos públicos mínimos y una señal booleana de identidad verificada. Favoritos usan Server Actions, grant de INSERT por columna y policies de dueño; `/cuenta/favoritos` pagina en consultas por lote y representa publicaciones inactivas sin snapshot del producto. La ubicación disponible sigue siendo municipio/estado aproximados; no se implementa radio hasta definir consentimiento, precisión y retención.

Fase 09 añade `src/features/messaging` y `src/features/notifications`: schemas Zod, repositorios `server-only`, Server Actions y páginas privadas para mensajes/notificaciones. La lista usa `list_my_conversations` con RLS invoker; el detalle lee los últimos 100 mensajes y permite cargar anteriores bajo RLS. Escrituras pasan por RPC autenticadas. El cliente se suscribe a `conversation:<uuid>` para INSERT de mensajes y a `notifications:<userId>` para refrescar los avisos; ambas uniones son privadas y sus payloads/consultas quedan sometidos a RLS. La notificación se crea transaccionalmente sin cuerpo de mensaje; el destinatario la marca como leída mediante RPC. E2E focal y regresión completa local pasaron, incluyendo aviso en vivo, marcado leído y denegación al tercero.

## Límites

- UI: src/app y src/components; formularios accesibles con estados explícitos.
- Presentación: route groups separan el shell público de las áreas de acceso, cuenta y administración sin cambiar las URLs.
- Identidad visual: componentes consumen tokens semánticos; la paleta se modifica en un único archivo de tokens.
- Negocio: módulos independientes en src/features; `features/auth` contiene acciones y esquemas de identidad.
- Datos: repositorios server-side y migraciones reproducibles.
- Seguridad: autorización en servidor y RLS como segunda barrera.
- Integraciones externas: adaptadores en src/lib con secretos exclusivamente server-side.

## Decisiones

Se conserva el monolito, pnpm y el App Router. El propietario eligió el proyecto Supabase Paradise existente para la base principal; Development y Preview deben quedar separados de Production. El detalle está en docs/DECISIONS.md y PROGRESO.txt.
