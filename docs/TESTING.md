# Pruebas

## Línea base previa

Antes de la reconstrucción, el código anterior pasó pnpm lint, pnpm typecheck, 29 pruebas Vitest, build Next.js y 6 pruebas Playwright Chromium. Estas pruebas validaban el producto anterior, no Paradise Circular.

## Nueva suite

Las pruebas del marketplace se incorporarán junto con cada fase. Usar solo datos ficticios y Supabase aislado. Nunca conectar pruebas de escritura a Production o a una Preview que use claves de Production.

### Último bloque validado — 2026-11-30

- F15 cierre de cuenta: migraciones `20261130133102`, `20261130133945` y `20261130134203` aplicadas en localhost sin reset y en Production como `20261130134637`, `20261130134708`, `20261130134719`. `account_closure.test.sql` local PASS 1 archivo/20 aserciones; verifica confirmación, grants, estado, pseudonimización, auditoría, idempotencia y bloqueo de reabrir. `pnpm typecheck`, `pnpm lint`, `pnpm build` PASS; `supabase db lint --schema public --fail-on error` termina sin errores y conserva tres warnings previos. GitHub Quality/Database PASS para `5410feb`; Vercel Production READY. No se probaron Storage/Auth Admin reales ni se procesó una cuenta remota.
- F16 vistas/conversión: pgTAP focal `admin_finance_reporting.test.sql` PASS 1 archivo/133 aserciones; incluye grants, RLS, escritura exclusiva de servidor, admin+AAL2, incremento agregado, exclusión de listings inexistentes y razón 1/2 = 5,000 puntos base. Vitest de contrato PASS 13/13; typecheck/lint/build PASS. MCP confirma Production `20261130135910`, tabla con RLS y RPC solo `service_role`/admin. No hubo datos remotos de analítica.

- F17 SEO técnico inicial: `pnpm lint`, `pnpm typecheck` y `pnpm build` PASS. Next.js genera `/robots.txt` y `/sitemap.xml`. La primera ejecución de typecheck se solapó con el build y reportó archivos `.next/types` transitoriamente ausentes; repetida después del build pasó. No se ejecutaron pruebas automatizadas adicionales en este bloque.
- GitHub Actions Quality y Database PASS en `2a0cbe6` y en el checkpoint documental `01232b4`. El deployment de Production para ambos SHA terminó `READY`; MCP comprobó `/robots.txt` y `/sitemap.xml` HTTP 200 en el deployment funcional.

- F16 reconciliación de dashboard: pgTAP focal `admin_finance_reporting.test.sql` PASS (1 archivo/118 aserciones). Con una venta interna sintética de 100,000 centavos y un cierre externo, comprueba periodo de 7 días, categoría desde snapshot, exclusión externa, y que suma de cantidades/importes por categoría coincide con totales. El fixture usa rollback y no toca Production.
- Corrección de Quality F16: la suite de `ede6a15` falló 1 prueba contractual porque el fixture `validSummary` no incluía los campos nuevos de ventas por periodo/categoría. Fixture actualizado; Vitest focal `dashboard-schema.test.ts` PASS 12/12 y typecheck PASS.
- F16 resumen por categoría: migración local `20261130130426_admin_dashboard_sales_breakdown.sql`, aplicada también a Production en forma incremental (62 migraciones remotas). `pnpm typecheck` y `pnpm lint` PASS; build en curso. La consulta usa snapshots de transacciones internas y excluye cierres externos; no se cargaron datos remotos de prueba.
- Avisos de disputas: migración local `20261130080821`, remota `20261130081104`. PgTAP focal `admin_finance_reporting.test.sql` PASS 1 archivo/110 aserciones; comprobó aviso a la contraparte al abrir, a ambas partes al resolver, aislamiento, lectura y marcado idempotente. `pnpm typecheck`, `pnpm lint`, `pnpm build` PASS. Production confirmó RLS y 0 avisos remotos.
- Quality sin backend: el workflow anterior ejecutaba todos los E2E sin iniciar Supabase; una ejecución local deliberada con variables vacías mostró 7 fallos esperados de integración, 3 PASS y 1 SKIP. Se acotó CI a tres E2E públicos compatibles con ese entorno; comando exacto local PASS 3/3. El flujo completo permanece en `pnpm test:e2e:local` contra loopback y no se presenta como verificado por CI.
- GitHub Actions de `4ce532a` falló: Quality prerenderizaba `/cuenta/disputas` y `/admin/publicaciones` sin variables Supabase; Database generaba tipos de `graphql_public` además de `public`. Se corrigió con render dinámico de layouts privados y `--schema public` en el workflow. Build local con variables Supabase vacías PASS y diff exacto de tipos PASS. La ejecución remota del ajuste está pendiente.
- F14 peso declarado: pgTAP focal `admin_finance_reporting.test.sql` PASS 1 archivo/100 aserciones; comprobó snapshot de 4,200 g en venta interna y exclusión de cierre externo con 8,000 g. `pnpm typecheck`, `pnpm lint` y `pnpm build` PASS. Supabase Production reportó cero transacciones y `reportedWeightGrams: null`, sin datos de prueba remotos.
- F15 visibilidad de disputa entre participantes: migración local `20261130075741`, remota `20261130075822`. PgTAP focal 1 archivo/96 aserciones PASS; el vendedor ve el caso que abrió el comprador y su resolución, mientras el administrador no participante no accede por la RPC personal. No se ejecutó E2E de la pantalla para este ajuste SQL.
- F15 resolución de disputas: migraciones locales `20261130075110` y `20261130075200` aplicadas; remotas `20261130075310` y `20261130075311`. La segunda corrigió una proyección de título errónea de la primera sin reescribirla. PgTAP focal 1 archivo/93 aserciones PASS, incluida denegación para participante admin, AAL1, lectura de cola, resolución idempotente y estado comercial intacto. `pnpm typecheck`, `pnpm lint`, `pnpm build` PASS (incluida `/admin/disputas`). Sin E2E del formulario ni caso real remoto.
- F15 disputa inicial: pgTAP `admin_finance_reporting.test.sql` PASS (1 archivo/80 aserciones) para apertura por comprador, reintento idempotente, denegación a un admin no participante, aislamiento de lectura y estado comercial intacto. `pnpm lint`, `pnpm typecheck`, `pnpm build` PASS (incluida `/cuenta/disputas`). MCP aplicó migración y confirmó RLS, grant autenticado y cero casos remotos. No se ejecutó E2E del formulario.
- Verificación remota de solo lectura: Supabase CLI `config pull --dry-run` sobre el ref exacto `fqrzfulabbjvcdusrvhu` completó sin escritura; Vercel deployment `3bf085c` READY, `/impacto` HTTP 200 y `/admin/eliminaciones` mostró login sin sesión. No se creó usuario remoto ni se probó SMTP/CAPTCHA autenticado.
- F15 cola de eliminación: pgTAP focal `account_deletion_requests.test.sql` PASS (1 archivo/19 aserciones) tras acotar dos conteos a los IDs del fixture; verificó denegación AAL1 y lectura AAL2. `pnpm lint`, `pnpm typecheck`, `pnpm build` PASS (ruta `/admin/eliminaciones`). MCP confirmó la migración remota, ACL anon denegado y cero solicitudes remotas. No se ejecutó E2E de esta vista admin.
- F15 solicitudes de eliminación: pgTAP `account_deletion_requests.test.sql` PASS (1 archivo/16 aserciones), incluidos idempotencia, privacidad entre cuentas, cancelación, nueva solicitud y anonimización al borrar un usuario. Primer E2E falló durante la limpieza por trigger inmutable; migración forward-only lo corrigió y la segunda ejecución `pnpm test:e2e:local -- e2e/privacy.spec.ts` PASS (1 caso, build incluido). No se crearon solicitudes en Production; MCP leyó cero filas y grants acotados.
- F15 exportación autenticada: primer E2E focal falló con HTTP 503 porque `reviews` no permite SELECT directo; se corrigió con RPC de reseñas propias. Después, pgTAP `transaction_reviews_reputation.test.sql` PASS (1 archivo/79 aserciones) y `pnpm test:e2e:local -- e2e/privacy.spec.ts` PASS (1 prueba, build incluido). Dos cuentas ficticias y limpieza final; se verificaron 401/200, `no-store`, datos propios y ausencia de datos ajenos. Migración local y Supabase Production aplicadas; ninguna escritura E2E contra remoto.
- F15 exportación: `pnpm typecheck`, `pnpm lint` y `pnpm build` PASS; `curl` sin sesión a `/api/cuenta/datos` en `next start` local devolvió HTTP 401 y `Cache-Control: private, no-store, max-age=0`. No se probó aún descarga autenticada, cobertura exhaustiva de tablas ni archivo grande.
- F14 impacto personal/UI básica: pgTAP focal `admin_finance_reporting.test.sql` PASS (1 archivo/72 aserciones), `pnpm lint` PASS, `pnpm typecheck` PASS y `pnpm build` PASS (39 páginas estáticas generadas). No se repitió E2E completo ni se probaron escrituras remotas. El RPC personal tiene grant solo para `authenticated`; MCP verificó ACL y `search_path` remoto.
- F14 conteos reales: `pnpm dlx supabase@3.4.0 test db supabase/tests/database/admin_finance_reporting.test.sql` PASS (1 archivo/66 aserciones). La RPC en Production respondió con cero conteos y listas vacías mediante lectura MCP. No se repitieron suites generales por este cambio SQL acotado.
- `pnpm lint` y `pnpm typecheck`: PASS.
- `pnpm test`: 28 archivos/126 pruebas PASS.
- `pnpm dlx supabase@3.4.0 test db`: 22 archivos/1,062 aserciones pgTAP PASS (incluye 15 comprobaciones nuevas de reputación y 4 de visibilidad/validación de las RPC públicas).
- Suites focales de auditoría RPC: 3 archivos/96 aserciones PASS (`public_catalog`, `marketplace_radius`, `admin_platform_identity_settings`). El test del artículo activo con categoría inactiva falló antes de corregir el helper y pasa tras la migración nueva.
- `pnpm dlx supabase@3.4.0 db lint --schema public,private --fail-on error`: exit 0; tres avisos `extra` preexistentes en RPC de imágenes y pagos.
- `pnpm test:e2e:local`: 9 PASS, 1 SKIP intencional; build Next.js 16.3.0 de 37 rutas PASS.
- `pnpm test:e2e:local:captcha-fail`: 1 PASS (Auth local rechaza token falso).
- Todos los tests usaron Supabase loopback y datos sintéticos. No acreditan el funcionamiento de Supabase Auth Production, Storage remoto, SMTP ni acceso autenticado a Vercel. La migración de seguridad se aplicó a Production aparte; no se ejecutaron pruebas de escritura comerciales remotas.
- Smoke remoto posterior al push: Vercel deployment `dpl_4UdsYpPuAadyHAN5MjnzXNrA1oaD` `READY`; portada y `/registro` HTTP 200; el registro contiene el campo de confirmación y widget hCaptcha; `/admin/sostenibilidad` redirige a login sin sesión. No se intentó crear una cuenta ni se probó sesión/Auth remota.
- El deployment Production de `6a7c2565617da2b5cdb2143613c91e7046de1599`, `dpl_3itHzN56LSkTXZ2vN9Q1sJ7D8F1t`, quedó `READY`; no se hizo smoke de rutas en este bloque SQL.

### Fase 03

- Vitest comprueba las preferencias admitidas y resuelve claro/oscuro/sistema.
- Playwright Chromium cambia los tres temas, emula cambios del tema del sistema y ejecuta axe-core con etiquetas WCAG seleccionadas en claro y oscuro.
- Playwright también verifica el salto de teclado al contenido, ausencia de overflow horizontal a 375 px y 404 para rutas antiguas.
- Resultado local el 2026-11-28: lint y typecheck sin errores; 5 pruebas unitarias; build Next.js genera `/` y `/_not-found`; 3/3 pruebas E2E pasan. axe-core no encontró violaciones WCAG seleccionadas en claro y oscuro. Esto no cubre dispositivos físicos ni lectores de pantalla.

Comandos existentes:

- pnpm lint
- pnpm typecheck
- pnpm test
- pnpm build
- pnpm test:e2e
- pnpm test:e2e:local
- pnpm test:e2e:local:captcha-fail

### Fase 04 — base de datos y autorización

- Estado: migraciones fundacional y de Storage, junto con las suites pgTAP, verificadas en la pila Supabase local. No se ha usado el MCP Supabase para escrituras porque apunta al proyecto anterior.
- Cobertura redactada: RLS habilitado en las cinco tablas; lectura pública de perfiles y categorías activas; aislamiento de roles, preferencias y consentimientos; inserción/edición de perfiles propios; prohibición de mutaciones cruzadas; consentimiento append-only de servidor y timestamp generado en DB; trigger `updated_at`; catálogo de 13 categorías, índices y campos privados ausentes.
- Comandos ejecutados el 2026-11-28: `supabase db reset` reconstruyó Postgres desde las migraciones y seed; `supabase test db` terminó con `Files=2, Tests=49, Result=PASS`. La prueba se ejecutó con `linked_project:null` en Podman rootless. En esta máquina se inició la pila con `logflare,vector` excluidos; CI usa el runtime Docker del runner.
- La primera ejecución detectó una construcción SQL no válida: un CTE que modificaba datos dentro de la expresión de una aserción. Se cambió por UPDATE bajo el rol autenticado y comprobación posterior del valor desde un rol con permiso de lectura. El segundo reset y la suite completa pasaron.
- CI local preparado en `.github/workflows/database.yml`: usa Supabase CLI 3.4.0 en GitHub-hosted Ubuntu, inicia la pila local, reconstruye migraciones/seed, corre lint de `public`, compara tipos generados y ejecuta pgTAP sin credenciales remotas. PyYAML aceptó su sintaxis y la comparación de tipos equivalente pasó localmente; el workflow todavía no se ha ejecutado en GitHub.
- `storage_foundation.test.sql` verifica visibilidad y límites de tres buckets, policies, aislamiento de lectura y escritura por UID y ausencia de update/delete directo para documentos de identidad. Resultado adicional: un smoke test HTTP local con dos cuentas sintéticas y PNG de 1 píxel verificó upload de avatar, publicación e identificación, descarga del archivo propio, URL firmada propia y denegación de descarga/URL/carga cruzada. Se limpiaron las cuentas y los objetos al finalizar.
- Se generó `src/types/database.types.ts` desde Postgres local. `pnpm lint` y `pnpm typecheck` pasaron después de generar los tipos.
- `supabase db lint --schema public --fail-on error`: sin errores. Al incluir `storage`, el analizador detecta SQL dinámico en tres funciones instaladas por Supabase; esos hallazgos quedan documentados y no se atribuyen a las migraciones Paradise.
- Esta validación cubre las cinco tablas fundacionales, grants/RLS, policies Storage y rutas de upload/download locales. No valida análisis de MIME por contenido frente a metadatos falsificados, migraciones remotas ni un proyecto aislado de Development.

### Fase 05 — Auth, CAPTCHA y perfiles

- Resultado local del 2026-11-28: `pnpm lint`, `pnpm typecheck`, `pnpm test` (4 archivos/15 pruebas) y build completaron correctamente. El build registró 13 rutas, incluyendo registro, login, recuperación, cuenta, perfil público y callback.
- `pnpm test:e2e:local`: 4 pasaron y 1 quedó omitida de forma intencional porque el escenario Turnstile Always fail se ejecuta separado.
- `pnpm test:e2e:local:captcha-fail`: 1 pasó; Supabase local rechazó el token inválido. Ambos escenarios usaron Mailpit y claves dummy oficiales, apuntaron a loopback, filtraron claves CLI y preservaron los datos de la base.
- `supabase test db`: 3 archivos/65 aserciones pgTAP pasaron desde la base reconstruida localmente. `supabase db lint --schema public --fail-on error` terminó sin errores.
- Cobertura observada: confirmación de correo, sesión/callback PKCE, perfil privado/público, privacidad del correo, recuperación, actualización de contraseña, logout/login, metadata de rol no confiable, consentimientos versionados y CAPTCHA inválido.
- Límites: no se probó SMTP/Turnstile remoto, alta con cuenta externa real, MFA/admin, verificación de identidad, lector físico ni notificaciones externas. Los tests no acreditan producción.

#### Actualización de proveedor — 2026-11-30 (verificada localmente)

- La integración y Supabase local usan hCaptcha nativo de Auth. El helper E2E solo se activa con `LOCAL_HCAPTCHA_MODE=pass`, origen exacto `http://127.0.0.1:3200` e iframe del widget visible; después inserta el passcode oficial de prueba en el input oculto. El backend Supabase Auth local valida el token.
- `pnpm test:e2e:local` pasó 9 escenarios y omitió 1 de forma intencional; `pnpm test:e2e:local:captcha-fail` pasó 1 y confirmó el rechazo de token falso. Ninguna prueba apuntó a servicios remotos.
- La ejecución del test no verifica configuración hCaptcha/SMTP en Supabase Production. La Site Key pública está en Vercel Production, pero la configuración del proveedor Auth remoto y un smoke autenticado siguen pendientes.

### Fase 06 — Verificación ficticia (verificada localmente)

- `pnpm test`: 6 archivos/23 pruebas PASS, incluida aceptación del checksum exacto, rechazo de bytes alterados, límites de imagen, reescritura JPEG sin EXIF/ICC y barreras del modo demo.
- `pnpm lint` y `pnpm typecheck`: exit 0. Build Next.js 16.3.0 completó mediante el helper local.
- `supabase test db`: 4 archivos/104 aserciones pgTAP PASS. Cubre email confirmado, solicitud pendiente única, Storage sin policies directas, grants/RLS, AAL1/AAL2, no auto-revisión, decisiones append-only, auditoría, carrera entre cierre y lectura, expiración y guardas de purga.
- `supabase db lint --schema public --fail-on error`: sin errores del esquema público. Tres migraciones de Fase 06 aplicadas al stack local sin reset; ningún cambio remoto.
- `pnpm test:e2e:local`: 4 PASS y 1 SKIP intencional porque CAPTCHA Always fail se ejecuta separado. Verifica registro/confirmación Mailpit, perfil público/privado, archivo arbitrario rechazado, fixture único, recuperación, TOTP/login MFA, denegación no-admin, cola admin+AAL2, preview JPEG auditada `no-store`, decisión y eliminación por Storage API.
- `pnpm test:e2e:local:captcha-fail`: 1 PASS; Auth rechazó el token inválido y el helper restauró el modo Always pass con volumen conservado.
- El mismo E2E revoca temporalmente el grant del RPC de finalización para simular un fallo de auditoría: el proxy responde 503 sin bytes ni caché y el grant se restaura en `finally`. Comprueba también `GET /api/internal/purge-verifications`: 401 sin secreto, y 200 con el secreto efímero, objeto real eliminado, metadata y evento de purga coherentes.
- Los permisos HTTP AAL1 y no-admin también se comprueban en pgTAP; no se creó un administrador persistente. Nunca usar `db reset` en el volumen del propietario ni documentos reales. Estas pruebas solo acreditan Supabase local, no un proyecto remoto.

### Fase 07 — Publicaciones (verificada localmente)

- `supabase test db`: seis archivos/245 aserciones pgTAP PASS. Incluye publicación y fotos, privacidad/duplicidad de reportes, cuenta suspendida, conflicto admin, retirada, resolución/auditoría y aceptación versionada sin INSERT de cliente.
- `supabase db lint --schema public --fail-on error`: exit 0, sin errores; tres advertencias `extra` identifican `v_listing` como variable no leída directamente en RPCs que bloquean filas con `FOR UPDATE`.
- `pnpm lint`, `pnpm typecheck` y `pnpm test`: PASS; Vitest informó diez archivos/38 pruebas.
- `pnpm build`: PASS dentro de `pnpm test:e2e:local`; Next.js 16.3.0 enumeró 27 rutas, incluidas política, moderación y reportes.
- `pnpm test:e2e:local`: PASS, 5 PASS y 1 SKIP intencional. El recorrido verificó alta Auth, aceptación de política, borrador y duplicación sin fotos, preview privada, precio inicial/cambio, carga y reordenamiento de WebP, IDOR, verificación ficticia, MFA, moderación, reportes y auditoría. Los fixtures se limpiaron al finalizar.
- Un intento E2E inicial encontró dos elementos con `role=status` en el test de copia, no un fallo de producto; el selector pasó a apuntar al mensaje específico y la corrida completa pasó. No hubo operaciones remotas.
- Fase 07 quedó verificada en local. No demuestra despliegue ni esquema remoto. Reserva/venta espera la máquina transaccional de Fase 10; catálogo y enlace de denuncia desde ficha esperan Fase 08. Retención legal de reportes/apelaciones sigue pendiente.

### Fase 08 — Catálogo, fechas, favoritos y búsqueda por radio (verificados localmente)

- `supabase test db`: PASS, diez archivos/324 aserciones pgTAP; incluye vista `security_invoker`, grants mínimos, búsqueda y privacidad del catálogo, 26 aserciones de favoritos, cuatro del índice parcial de fecha y 24 para PostGIS, GiST, RLS/grants privados, radios, filtros y borrado de ubicación.
- `supabase db lint --schema public --fail-on error`: PASS, sin errores; quedan tres advertencias `extra` preexistentes en RPCs de imágenes que bloquean con `FOR UPDATE`.
- `pnpm lint`, `pnpm typecheck` y `pnpm test`: PASS; Vitest tiene catorce archivos/56 pruebas. Pruebas cubren redondeo de coordenadas, validación/rangos y límites de fecha.
- Build Next.js 16.3.0: PASS, 30 rutas. `pnpm test:e2e:local`: PASS, seis pruebas y un SKIP intencional. E2E comprueba fecha local, rango futuro vacío, catálogo y filtros, guardar/listar/quitar favoritos, geolocalización sintética del vendedor/visitante, persistencia a precisión de dos decimales, distancia aproximada, selector de radio, URL sin coordenadas y quitar la búsqueda.
- La primera corrida pgTAP expuso dos errores del test (metadata Auth inválida y una comprobación privada bajo rol anon); se corrigieron en los fixtures y la corrida final pasó. Typecheck encontró un tipo requerido de `tsvector` no devuelto por el SELECT; el DTO omitió el campo, sin cast de runtime. No hubo fallos pendientes de estas pruebas.
- Todo verifica solo localhost. No se usaron MCP ni servicios remotos ni documentos reales. No se midió rendimiento con volumen comparable a producción; revisar catálogo/accesibilidad y costos antes de despliegue. Los tres avisos de `db lint public` son previos y pertenecen a RPCs de imágenes.

### Fase 09 — mensajería y notificaciones (verificadas localmente)

- `supabase test db`: PASS, 11 archivos/423 checks. Además de grants/RLS, inicio transaccional, buyer/seller/tercero/admin, elegibilidad, idempotencia, bloqueo y rate limit, se comprueba que el trigger emita avisos sin cuerpo, que solo el destinatario los lea, que el marcado sea propio/idempotente y que anon no pueda entrar a topics de avisos.
- Cuatro migraciones F09 aplicadas incrementalmente solo a PostgreSQL local 17.12: `20261129171434`, `20261129182702`, `20261129184007` y `20261129191502`. Las fallas iniciales de RPC/fixture se corrigieron forward-only, sin reescribir migraciones aplicadas. Las pruebas verifican salidas observables bajo RLS.
- `supabase db lint --schema public --fail-on error`: cero errores; tres avisos `extra` previos en RPCs de imágenes.
- E2E focal `pnpm test:e2e:local e2e/messaging.spec.ts`: PASS 1/1 (25.4 s); el helper compila y luego levanta la app con Supabase local/Mailpit. Comprueba inicio desde ficha, inbox seller, entrega de ambos sentidos mediante canales privados y 404 para tercero. Cuentas/publicación son ficticias, sintéticas y se eliminan tras el caso.
- `pnpm lint`, `pnpm typecheck` y `pnpm test`: PASS; Vitest 16 archivos/61 pruebas. El build de Next.js 16.3.0 pasó dentro de `pnpm test:e2e:local e2e/messaging.spec.ts`.
- E2E focal `pnpm test:e2e:local e2e/messaging.spec.ts`: PASS 1/1. Dos sesiones comprobaron aviso inicial, marcado leído, aviso nuevo recibido en Realtime, entrega bilateral de mensajes y 404 para tercero.
- Regresión `pnpm test:e2e:local` posterior a notificaciones: PASS, siete pruebas y una omisión intencional de CAPTCHA Always fail; build Next.js 16.3.0 de 25 rutas. E2E cubre Auth local, mensajes/avisos entre participantes, tercero denegado, axe en portada, catálogo vacío, teclado/viewport móvil, rutas legacy y política pública. Sin servicios remotos.

### Registro con confirmación de contraseña (verificado localmente)

- `registrationSchema` exige `passwordConfirmation` y valida igualdad en servidor antes de invocar `supabase.auth.signUp`; no se manda este segundo campo a Auth ni se persiste. Vitest cubre campo ausente, discrepancia y coincidencia.
- `pnpm test`: PASS, 16 archivos/62 pruebas; `pnpm lint`: PASS; `pnpm typecheck`: PASS.
- `pnpm test:e2e:local -- e2e/auth.spec.ts -g "registro, confirmación por correo"`: build Next.js 16.3.0 (25 rutas) PASS; Playwright PASS, 1 test/52.7 s. Recorre registros sintéticos, confirmación por Mailpit, perfil y las altas auxiliares del caso.
- Dos corridas iniciales detectaron selectores ambiguos/altas auxiliares sin el nuevo campo en el propio test; se ajustaron selectores por rol y se completaron todos los fixtures. La corrida final terminó PASS. Aparecieron avisos conocidos de Next/Supabase sobre `getSession` en logs E2E; no bloquearon la prueba ni se originan en este cambio.
- Todo fue local y sintético, sin migración o servicio remoto.

### Fase 10 — ofertas, reservas y transacciones (local + esquema remoto)

- `pnpm dlx supabase@3.4.0 test db`: PASS, 12 archivos/497 checks sobre `127.0.0.1:54322`.
- Cubre grants/RLS, aislamiento buyer/seller/tercero/admin, usuario no verificado, bloqueo, importes inválidos, idempotencia y colisión de clave, contraoferta, autorización de aceptación/rechazo/retiro, expiración, snapshot inmutable, reserva/cancelación, cierre externo sin comprador Paradise y conclusión auditable de ofertas competidoras.
- Cinco migraciones F10 se aplicaron en orden a localhost y al ref Paradise Production mediante push incremental (sin reset). La suite de base, migración y tipos remotos se verificaron; el proyecto remoto no se usó para escritura de filas de negocio ni pruebas E2E.
- Playwright focal de ofertas: 1 PASS; la suite completa `pnpm test:e2e:local`: 8 PASS/1 SKIP intencional. Dos sesiones probaron aceptación concurrente, prevención de reserva duplicada, cancelación y cierre externo. El helper eliminó sus fixtures y los recuentos finales fueron cero.
- `pnpm lint`, `pnpm typecheck`, `pnpm test` (17 archivos/70 pruebas), build Next.js 16.3.0/25 rutas, `git diff --check` y `db lint --schema public --fail-on error` pasaron. El linter SQL mantiene tres avisos `extra` preexistentes de RPCs de imágenes.
- La prueba confirma solo el flujo hasta `pending_payment` y su cancelación, además del cierre externo; no verifica pagos simulados, reembolsos, entrega ni finalización (Fase 11 y siguientes), Vercel ni SMTP/CAPTCHA remotos.
- La consulta de `db push --dry-run` posterior a la quinta migración falló al autenticar `cli_login_postgres`; no se reintentó con escritura. MCP `list_migrations`, CLI `migration list --remote` y SQL read-only confirmaron las 27 migraciones aplicadas y cuatro índices F10 válidos.

### Fase 11 — pagos académicos simulados y comisiones

- `pnpm dlx supabase@3.4.0 test db`: PASS, 13 archivos/581 aserciones en `127.0.0.1:54322`. Añade verificación de RLS/grants de las siete tablas financieras, roles del procesador/refund, cinco escenarios, resolución del mismo intento pendiente, colisión/idempotencia, máximo de intentos, tasas snapshot, redondeo half-up exacto, asientos balanceados, reembolsos compensatorios, estados de entrega/finalización y cancelación no pagada.
- `pnpm typecheck`, `pnpm lint` y `pnpm test`: PASS; Vitest 18 archivos/78 pruebas. Build Next.js 16.3.0 generó 25 rutas sin errores.
- `pnpm test:e2e:local -- e2e/payments.spec.ts`: PASS, 1/1. Dos cuentas sintéticas locales crean oferta/reserva, dejan un intento pendiente y lo resuelven con la misma clave, simulan éxito, el vendedor confirma entrega y el comprador completa. Segundo artículo verifica reembolso antes de entrega y reapertura a `active`.
- `pnpm test:e2e:local -- e2e/offers.spec.ts`: PASS, 1/1 tras corregir el cleanup local para borrar el historial append-only y la comisión antes de la transacción. `pnpm test:e2e:local`: PASS, 9 pruebas y 1 omitida intencionalmente (la prueba de CAPTCHA inválido queda omitida por diseño en la suite principal).
- El E2E exige `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321`, utiliza el helper de loopback y limpia entradas append-only con operaciones de limpieza exclusivamente locales; después se verificó que usuarios y filas de pruebas de listings, transacciones, pagos, eventos, commissions, refunds y ledger están en cero.
- `src/types/database.types.ts` se compara con los tipos CLI sin formato del workflow, solo quitando trailing whitespace, para que `database.yml` pueda reproducirlo.
- Las migraciones F11 están aplicadas al proyecto Paradise Production; allí solo se verificaron esquema/grants y recuentos con MCP/SQL read-only. No se ejecutó E2E ni escritura de datos de negocio en remoto. El advisor informa un warning `extra` adicional por variable no leída en el RPC de refund; no bloquea lint SQL y queda registrado para corrección posterior.

### Fase 12 — reseñas y reputación

- `pnpm dlx supabase@3.4.0 test db`: PASS, 14 archivos/642 aserciones. Incluye autoría de comprador/vendedor, ratings y comentarios inválidos, no duplicación, transacciones incompletas/externas, revelado simultáneo, ventana de 14 días, respuestas únicas, reportes repetidos, límite temporal, conflictos de moderación AAL2, ocultamiento, estadísticas y auditoría append-only. Comprueba también conteos públicos de compras/ventas y que no expongan IDs.
- `pnpm test`: PASS, 19 archivos/82 pruebas; los esquemas Zod verifican datos válidos, límites, código de resolución y descripciones de “otro”. `pnpm lint` y `pnpm typecheck` pasaron después de añadir los flujos de servidor e interfaz.
- Build local Next.js 16.3.0: PASS; incluye `/admin/resenas`, perfil público y conversación. El E2E focal `pnpm test:e2e:local -- e2e/payments.spec.ts` pasó 1/1: compra local, primera opinión no visible aún, publicación cuando la contraparte opina, estadísticas y respuesta. El primer intento expiró por un perfil de prueba mal dirigido; el fixture se limpió y el test se corrigió antes del PASS.
- Todas las escrituras de E2E apuntan a `127.0.0.1`; el E2E actualizado comprueba `/cuenta/operaciones` para comprador y vendedor. La regresión completa final, después del historial privado, pasó 9/1 SKIP intencional; el E2E focal posterior pasó 1/1. Después se verificaron cero perfiles/listings/transacciones/reseñas sintéticos. La corrida completa emitió una vez un log Next.js `The destination stream closed early` tras ofertas; no se reprodujo en el E2E focal y no cambió el resultado PASS. No hay fixtures ni escrituras de prueba remotos.
- `db lint --schema public --fail-on error`: exit 0. La advertencia nueva de volatilidad de `get_conversation_review_state` se corrigió con migración forward-only. Quedan cuatro avisos `extra` previos: tres variables de bloqueo en funciones de imagen y una variable local en refund.
- Sincronización de esquema verificada por MCP: cuatro migraciones F12 presentes por nombre en `fqrzfulabbjvcdusrvhu`, 37 tablas públicas con RLS, grants de vistas/RPC y cero filas de negocio o fixtures. Esto fue una comprobación de metadatos/SELECT; no equivale a E2E remoto.

### Fase 13 — dashboard administrativo agregado

- `pnpm dlx supabase@3.4.0 test db`: PASS, 15 archivos/688 aserciones. `admin_dashboard_summary.test.sql` prueba grants, RLS, aislamiento a admin activo con AAL2 y correo confirmado, periodos, ventas/commissiones simuladas, reporting, series diarias y ausencia de PII/UUID.
- `pnpm test`: PASS, 20 archivos/94 pruebas; el contrato Zod conserva montos como cadenas enteras, rechaza campos adicionales y evita marcar cobro real. `pnpm lint` y `pnpm typecheck` pasan.
- `pnpm build`: PASS; Next.js 16.3.0 generó 28 rutas e incluye `/admin` dinámica.
- `pnpm test:e2e:local -- e2e/auth.spec.ts -g "registro, confirmación por correo"`: PASS, 1/1. El test obtiene admin+AAL2 local, carga el resumen, cambia a 7 días y revisa viewport de 390 px sin overflow. Una corrida inicial encontró navegación de 556 px; se corrigió el wrap y la repetición pasó.
- `db lint --schema public --fail-on error`: exit 0, sin errores; conserva cuatro avisos `extra` previos (tres variables de imagen y una de refund). La migración fue aplicada en Production por MCP y el historial/grants fueron verificados de solo lectura; no hubo E2E remoto.

### Fase 13 — directorio, cambios de estado y bitácora

- `pnpm dlx supabase@3.4.0 test db`: PASS, 16 archivos/743 checks; el nuevo pgTAP añade 55 casos para grants/RLS, rol+AAL2+correo confirmado+cuenta activa, búsqueda y filtros acotados, respuesta sin correos/documentos, prevención de auto-cambio/cuentas admin/cierre, razones de reactivación, atomicidad, no-op idempotente, auditoría minimizada y trigger append-only.
- `pnpm test`: PASS, 21 archivos/99 pruebas, incluidos cinco contratos de DTO/forms. `pnpm lint`, `pnpm typecheck`, `pnpm build` (30 rutas) y `db lint --schema public --fail-on error` pasan; db lint conserva cuatro avisos `extra` anteriores de imágenes/refund.
- `pnpm test:e2e:local -- e2e/auth.spec.ts -g "registro, confirmación por correo"`: PASS 1/1; además del alta local/MFA prueba dashboard, directorio sin email, suspensión/reactivación controlada, bitácora y viewport 390 px. Todo se ejecutó contra `127.0.0.1` y Mailpit.
- El E2E elimina las cuentas y publicaciones sintéticas antes/después de la corrida, pero no borra los tres eventos locales creados: la bitácora se valida como append-only y los nombres se desvinculan al borrar el perfil. No hay perfiles/listings de prueba locales restantes.
- MCP lista la migración remota como `20261130012822 admin_audit_account_controls`. SQL remoto de solo lectura confirma grants/search_path/trigger y cero perfiles/eventos. No se creó cuenta admin ni se ejecutaron RPC de negocio en Production.

### Fase 13 — permisos granulares

- `supabase test db`: 17 archivos/794 checks PASS. `granular_admin_permissions.test.sql` cubre lectura propia del contexto, tabla privada sin acceso API, grant/revoke global+AAL2 auditados, prohibición de autoasignación, gating por cuenta/email, mínimo alcance, módulo cruzado, cuentas de staff no modificables y denegación de AAL1/no-admin.
- `pnpm test`: 22 archivos/103 pruebas PASS. `pnpm lint`, `pnpm typecheck`, `pnpm build` (31 rutas) y `db lint --schema public --fail-on error` PASS; quedan cuatro advertencias `extra` anteriores por variables no leídas.
- `pnpm test:e2e:local -- e2e/auth.spec.ts`: 1 PASS, 1 SKIP intencional (CAPTCHA Always-fail es un escenario separado). El flujo registra/verifica una cuenta sintética, habilita MFA, concede/revoca moderación desde UI, confirma la bitácora, cambia navegación y prueba acceso denegado a cuentas. Los datos de la cuenta se limpian en loopback; los eventos auditables permanecen por append-only.
- Las migraciones `20261130020126` y `20261130022106` se aplicaron en Production tras dry-run. La verificación remota fue de historial, esquema, RLS y grants; no se ejecutaron E2E ni mutaciones funcionales remotas.

### Fase 13 — finanzas administrativas

- `supabase test db`: PASS, 18 archivos/855 checks. `admin_finance_reporting.test.sql` añade 61 aserciones sobre grants/RLS/AAL2, admin no confirmado, scope delegado, configuración de comisión versionada e idempotente, snapshots históricos, ledger simulado, cierres externos separados, DTO sin emails y agregados de categoría/vendedor limitados a ventas internas completadas.
- `pnpm test`: PASS, 24 archivos/109 pruebas. Incluye límites del rango/búsqueda, conversiones exactas a puntos base, validación estricta del DTO, normalización de montos para CSV y neutralización de celdas fórmula.
- `pnpm lint`, `pnpm typecheck`: PASS. `pnpm test:e2e:local -- e2e/auth.spec.ts -g "registro, confirmación por correo y perfil privado/público funcionan localmente"`: PASS 1/1; con admin local+AAL2 abre `/admin/finanzas`, solicita la descarga y verifica el nombre del CSV. El helper compila Next.js 16.3.0 con 33 rutas y apunta solo a `127.0.0.1`, Auth local y Mailpit; no hace reset.
- `pnpm dlx supabase@3.4.0 db lint --schema public --fail-on error`: exit 0; quedan cuatro avisos `extra` previos por variables usadas para bloquear filas en RPC de imagen/reembolso.
- Supabase Advisors local/remoto conserva findings fuera de este bloque: tres vistas públicas `SECURITY DEFINER` de reputación (nivel ERROR), funciones `SECURITY DEFINER` con permisos deliberados y tablas RLS sin grants API directos. Están registradas en `docs/SECURITY.md`; requieren revisión en la fase de auditoría de seguridad. Las funciones del reporte financiero sí rechazan `anon` y `service_role` y requieren `authenticated`+admin+AAL2.
- MCP aplicó ambas migraciones financieras a `fqrzfulabbjvcdusrvhu`; SQL remoto read-only confirmó ambas versiones por nombre, 37/37 tablas públicas con RLS y cero usuarios/perfiles/operaciones. No se ejecutó la función ni se descargó CSV contra Production.

### Fase 13 — configuración de categorías

- pgTAP `admin_category_configuration.test.sql` valida RLS y privilegios, ejecución solo para authenticated con chequeos internos admin+AAL2, rechazo de AAL1 y staff delegado, payload UUID idempotente, slug inválido, alta/edición, no-op sin auditoría ni cambio de `updated_at`, registro append-only y bloqueo de desactivación con publicaciones activas. El fixture transaccional usa únicamente perfiles/listings sintéticos y termina en rollback.
- Vitest valida los DTOs estrictos y los límites de formulario. `pnpm test:e2e:local -- e2e/auth.spec.ts -g "registro, confirmación por correo y perfil privado/público funcionan localmente"` comprueba que el admin sintético abre `/admin/configuracion` y ve el catálogo; la escritura está cubierta por pgTAP.
- Estado tras ejecutar: pgTAP PASS 19 archivos/888 checks; Vitest PASS 25 archivos/112 pruebas; lint, typecheck y build de 34 rutas PASS; E2E local 1/1 PASS. Todos los endpoints E2E apuntan a loopback/Mailpit. `db lint --schema public --fail-on error` exit 0, conserva cuatro avisos `extra` previos de variables defensivas no leídas.

### Identidad pública general (Fase 13)

- pgTAP `admin_platform_identity_settings.test.sql`: 43 checks. Verifica RLS/grants, RPC pública acotada, autorización admin+AAL2, normalización de correo, idempotencia, no-op, timestamps, snapshots append-only y ausencia del UUID del actor en el DTO.
- Vitest valida el esquema de formulario y el DTO público estricto. E2E local inicia sesión con administrador sintético+AAL2, abre `/admin/configuracion/general` y comprueba los valores por defecto sin modificarlos. La primera pasada detectó el UUID interno sobrante en el RPC; la migración forward-only `minimize_admin_platform_identity_dto` lo elimina y la regresión E2E final pasó 1/1.
- Suite tras el arreglo: pgTAP 20 archivos/931 checks y Vitest 26 archivos/115 pruebas PASS. Lint, typecheck y build de 35 rutas PASS. `db lint` termina sin errores y conserva cuatro avisos `extra` preexistentes.

### Límite configurable de fotografías (Fase 13, solo localhost)

- pgTAP `admin_listing_image_limit.test.sql`: 54 aserciones de RLS/grants, denegación a anon/usuario/AAL1, autorización admin+AAL2, rango 1–10, idempotencia, no-op sin evento ni cambio de timestamp, registro de fotos por service role, límite DB, reducción sin borrar metadata y denegación de cargas posteriores al nuevo máximo.
- Vitest: 27 archivos/122 pruebas PASS; incluye esquema de configuración y límites del formulario. La regresión Playwright completa local pasó 9 pruebas, 1 SKIP intencional; su build produjo 36 rutas.
- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:e2e:local`, `pnpm dlx supabase@3.4.0 test db` (21 archivos/985 aserciones) y `pnpm dlx supabase@3.4.0 db lint --schema public --fail-on error` pasaron. Este último conserva tres advertencias `extra` en funciones previas de reordenado, borrado de metadata y reembolso.
- Las migraciones se aplicaron solo en localhost. No se probaron mutaciones ni cargas remotas.

## Cobertura progresiva

Se requieren pruebas de validación, autorización, RLS, almacenamiento privado, concurrencia e idempotencia, pagos simulados, prevención de doble conteo ambiental, accesibilidad, responsive y flujo E2E. Cada resultado se registrará en PROGRESO.txt con comando y conteo observados.

### Fase 14/18 — transacción y participación ambiental personal (2026-11-30)

- `pnpm test:e2e:local -- e2e/payments.spec.ts`: PASS 1/1 en 22.4 s. El flujo de dos cuentas completa oferta, reserva, pago simulado y entrega; el artículo reutilizado tiene 2,500 g sintéticos declarados. Después de completar, el comprador ve exactamente 1 compra y el peso declarado, y la vendedora exactamente 1 venta y el mismo peso como participación. La UI mantiene CO₂/agua/residuos como no disponibles. El caso sigue con reseñas y prueba un reembolso separado.
- El primer intento se agotó al no volver el comprador al hilo tras visitar su impacto. Se corrigió esa navegación; la repetición focal pasó. Todas las operaciones y limpieza usan Supabase local loopback/Mailpit. El test no verifica pago real, impacto científico, Auth/SMTP Production ni la venta concreta en métricas de administrador. El admin+AAL2 y la exportación CSV se prueban en un E2E separado; el vendedor no se convierte en administrador durante su sesión comercial.
