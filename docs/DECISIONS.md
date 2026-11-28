# Decisiones técnicas

## 2026-11-28 — Rebuild circular

1. **Monolito modular:** mantener Next.js App Router y organizar producto por features; no añadir microservicios sin una necesidad demostrada.
2. **Base nueva y aislada:** no reutilizar el Supabase conectado anteriormente, que contiene recursos del producto previo. Preservarlo sin escrituras.
3. **Ramas locales:** conservar el original en backup/paradise-inmobiliaria-2026-11-28 y trabajar en rebuild/paradise-circular.
4. **Idioma y moneda:** interfaz inicial en español de México y MXN; instantes almacenados consistentemente en UTC.
5. **Pagos:** proveedor simulado para la etapa académica; sin tarjetas reales ni custodia.
6. **Impacto:** publicar únicamente indicadores con factores y metodología respaldados; sin datos disponibles no se inventan métricas.
7. **Despliegue:** no usar la rama de producción actual hasta validar y obtener autorización específica.
## 2026-11-28 — presentación inicial

- Se usan route groups de App Router para compartir layouts por audiencia sin agregar prefijos a las URLs.
- El tema guarda una preferencia (`system`, `light` o `dark`) separada del tema resuelto (`light` o `dark`). Un script pequeño en el `<head>` aplica el tema antes del primer render; si se elige `system`, cambios de `prefers-color-scheme` se reflejan en la página.
- Los colores de interfaz se centralizan como tokens CSS semánticos. Los estilos globales usan esos tokens, mientras que los colores de la paleta se mantienen en `src/styles/tokens.css`.
- La portada comunica alcance y estado. No incluye CTA que prometa catálogo, registro o transacciones antes de implementar esas funciones.

## 2026-11-28 — Base de datos circular

- El diseño usa migraciones imperativas timestamped con Supabase CLI: la carpeta activa parte vacía, y los cambios deben quedar versionados y revisables.
- No habrá cambios de esquema al ref Supabase anterior. Las pruebas se ejecutarán en una pila local o en un proyecto remoto nuevo y aislado.
- `profiles` contendrá solo campos públicos; correo y preferencias privadas se separan. La asignación de `admin` requiere un bootstrap fuera del cliente y auditoría; no se confía en `raw_user_meta_data`.
- `listing-images` será privado inicialmente, con URLs firmadas cortas para publicaciones visibles; no se expondrán objetos de publicaciones rechazadas por hacer público el bucket.
- El ER y las cardinalidades están documentados en `docs/DATABASE.md`; no se considera implementado hasta aplicar/reproducir migraciones y probar RLS/Storage.
- La migración fundacional no crea un trigger de Auth ni otorga al cliente escritura en `user_roles` o `user_consents`. Fase 05 implementará bootstrap controlado del rol `user` y guardado de consentimiento desde servidor después de validar la versión aceptada.
