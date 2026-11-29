# Seguridad

## Estado

Fases 04 y 05 están verificadas únicamente en la pila local. Tres migraciones crearon el esquema, buckets y bootstrap de Auth; 65 aserciones pgTAP pasaron. Supabase Auth con confirmación de correo, Turnstile dummy, SSR/PKCE, perfiles y controles RLS pasó pruebas locales con Mailpit. No se aplicaron migraciones remotas ni se verificó un SMTP o CAPTCHA de producción. Los buckets `listing-images` e `identity-documents` permanecen privados; la revisión administrativa de identidad aún no existe y queda para Fase 06. El Supabase anterior no es evidencia para esta app ni será modificado.

La auditoría inicial de Fase 06 encontró que las policies actuales de identidad cubren solo lectura/carga del propietario. No hay datos de solicitudes, rol de revisor configurado, acceso admin auditado, validación binaria o flujo que recopile documentos. No habilitar carga administrativa hasta que la migración/endpoint de servidor implemente permisos, MFA/AAL2 y eventos de auditoría probados.

Diseño de Fase 06 pendiente de implementación: revisar rol `admin` de la base y AAL2 en servidor; no otorgar acceso directo de Storage al revisor. La ruta privilegiada deberá emitir URL de hasta 60 segundos solo tras registrar el evento de acceso, y fallar cerrada si no puede auditar. Un revisor no puede aprobar su propia verificación. El modo demo no estará habilitado en Production.

## Controles requeridos

- Validar entradas y autorización en servidor; no confiar en estados enviados por el navegador.
- RLS en tablas expuestas, Storage privado para datos sensibles y mínimo privilegio.
- Nunca exponer service_role, claves secretas ni tokens en código de cliente, logs o Git.
- Proteger operaciones sensibles con rate limiting, límites de solicitudes, idempotencia y auditoría minimizada.
- Evitar IDOR, XSS, CSRF donde aplique, escalamiento de privilegios y caché pública de datos privados.
- MFA para operaciones administrativas sensibles; separación de permisos y revisiones auditables.
- Usar CAPTCHA integrado con Auth sin validar dos veces un token de un solo uso.
- No recopilar identificaciones reales ni datos de pago reales en la fase académica.
- El trigger `private.handle_auth_user_created()` valida nombre público y versiones de consentimiento, ignora `raw_user_meta_data.role`, crea únicamente el rol `user` y ejecuta con `search_path` fijo y permisos de ejecución revocados a roles de API.
- La sesión se refresca en `src/proxy.ts` mediante `getClaims`; el callback PKCE mantiene el host del site URL configurado para que el intercambio no pierda cookies. Las rutas privadas también verifican la identidad del lado servidor.
- Los helpers E2E usan las claves dummy oficiales únicamente contra Supabase local. El script comprueba el endpoint loopback y no hace reset ni elimina datos de la base.
- La pila local establece límites nativos de Supabase Auth para sign-in/sign-up, verificación de tokens, refresh y envío de correo. Falta revisar/configurar límites por proyecto remoto; no hay rate limiting global por IP para toda la aplicación.

## Verificación

Las migraciones limitan el cliente a crear/editar su propio perfil, administrar sus preferencias, leer sus consentimientos y asignaciones de rol y consultar categorías activas. Los roles no son escribibles por `anon` ni `authenticated`; las aceptaciones se insertan dentro del trigger de alta, y `accepted_at` queda bajo el valor por defecto de PostgreSQL. El schema `private` no se expone a la API.

Las 65 aserciones pgTAP ejercitan grants/RLS de perfiles, roles, preferencias, consentimientos, categorías, bootstrap Auth y Storage. Un smoke test HTTP local anterior validó objetos sintéticos y aislamiento. El E2E Auth cubre confirmación por Mailpit, callback PKCE, perfil público sin correo, recuperación/cambio de contraseña, logout/login y CAPTCHA inválido. `db lint` no encontró errores en `public`. No se verificó flujo remoto, configuración SMTP/CAPTCHA, permisos admin/MFA, verificación de INE ni detección MIME basada en bytes. No extrapolar cobertura local a proyectos remotos.
