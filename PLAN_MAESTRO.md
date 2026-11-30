# PLAN_MAESTRO — Paradise Circular

**Producto:** Paradise, marketplace de economía circular en español de México, moneda MXN.
**Eslogan inicial:** Dale una segunda vida. Construye un mejor planeta.
**Estrategia:** monolito modular sobre Next.js App Router, TypeScript estricto, Supabase y Vercel.
**Fuente de continuidad:** PROGRESO.txt.
**Fecha de línea base:** 2026-11-28.

## Principios de ejecución

- Prioridad actual del propietario (2026-11-30): conservar el alcance funcional completo y acelerar la entrega académica. Las listas de pruebas de cada fase describen cobertura deseada, no obligan a repetir todas las suites tras cada cambio pequeño. Validar el flujo y los permisos afectados durante el desarrollo; reservar la regresión integral para cambios transversales y Fase 18.
- Atender defectos de seguridad observados o plausibles con una ruta concreta de exposición; no detener el avance funcional por una revisión exhaustiva de avisos sin explotación demostrada. Se mantienen los límites de secretos, datos privados, pruebas remotas, pagos simulados y documentos ficticios.
- El propietario solicitó el rediseño UI/UX integral en la rama separada `redesign/paradise-circular` el 2026-11-30. Ese trabajo conserva rutas y reglas de negocio, no cambia el estado de fases funcionales y no se despliega a producción hasta completar la validación visual.
- Trabajar en `rebuild/paradise-circular` y mantener `backup/paradise-inmobiliaria-2026-11-28`. El propietario autorizó publicar cada bloque verificado por fast-forward a `main`; comprueba Vercel después de cada push.
- El respaldo inicial del árbol de trabajo y las ramas deben verificarse antes de eliminar legacy. Las variables secretas y .env.local quedan fuera de los respaldos y Git.
- El propietario eligió conservar el mismo Supabase Paradise `fqrzfulabbjvcdusrvhu`, autorizó reemplazar una vez el esquema inmobiliario (reset ya realizado el 2026-11-29) y aplicar nuevas migraciones incrementales validadas. No repetir el reset; las pruebas con escritura siguen limitadas a localhost.
- No escribir en una base de Preview o producción desde pruebas. Separar proyectos/variables por ambiente antes de habilitar escrituras.
- No recopilar identificaciones reales ni aceptar pagos reales. Usar archivos ficticios claramente marcados y proveedor de pagos simulado.
- El propietario autorizó el push fast-forward de cada bloque funcional verificado a `main`; comprobar SHA remoto antes y deployment Vercel después. No usar force push ni inferir éxito sin respuesta confirmada. Cambios destructivos adicionales y costos necesitan autorización específica.
- Cada fase depende de la anterior y tiene una puerta de salida. Fallos críticos de seguridad, integridad o compilación bloquean la fase dependiente.
- Actualizar PROGRESO.txt antes y después de cada bloque sustancial. CHANGELOG.md y documentación temática se actualizan junto al cambio funcional correspondiente.
- Estados permitidos: PENDIENTE, EN PROGRESO, BLOQUEADO, IMPLEMENTADO y VERIFICADO. La interfaz por sí sola solo permite IMPLEMENTADO, nunca VERIFICADO.
- Registrar evidencia reproducible y distinguir resultados observados, configuración reportada por el propietario e hipótesis.

## Línea base confirmada

- El repositorio local todavía implementa el producto inmobiliario. La línea base local pasa lint, typecheck, 29 pruebas Vitest, build y 6 pruebas E2E Playwright Chromium.
- Stack observado: Next.js 16.3.0, React 19.3.0, TypeScript 5.9.x, Tailwind 4.3.0, Supabase JS/SSR, MapLibre, Vitest 4.1.12, Playwright, pnpm 12.19.0 y Node 26.13.1. El repositorio usa un solo pnpm-lock.yaml.
- Hay 36 rutas detectadas por build, 13 módulos en src/features y 26 migraciones locales inmobiliarias.
- Supabase MCP es de lectura/escritura para el proyecto antiguo, pero no expone creación de proyectos. GitHub MCP no está disponible y gh no tiene credenciales válidas. Vercel MCP no se cargó; Vercel CLI autenticado confirmó el proyecto existente en modo de lectura.
- Ver los resultados y las limitaciones detalladas en PROGRESO.txt. El deployment de Paradise actual no es el destino de la nueva aplicación.

## Fases

### FASE 00 — Auditoría inicial del repositorio, estado técnico y MCP

- **Objetivo:** conocer el estado local y remoto antes de modificar el código.
- **Dependencias:** ninguna.
- **Tareas:** inspeccionar continuidad y documentación, árbol, rama, historial, diferencias y archivos ignorados; revisar dependencias, rutas, pruebas, migraciones y configuración sin revelar secretos; inspeccionar capacidades MCP reales, proyecto Supabase, repo GitHub y proyecto/deploy Vercel; correr checks base.
- **Criterios de aceptación:** riesgos, recursos reutilizables y legacy identificados; capacidades y límites de cada conexión distinguidos; resultados base documentados sin atribuirlos a cambios futuros.
- **Pruebas/evidencia:** salidas de lint, typecheck, Vitest, build y Playwright; inventarios locales; consultas remotas de solo lectura.
- **Riesgos:** una lista vacía de migraciones no demuestra que la base esté vacía; MCP instalado no implica permisos ni herramientas en la sesión.
- **Estado:** VERIFICADO el 2026-11-28. Evidencia en PROGRESO.txt.

### FASE 01 — Respaldos, rama de reconstrucción y estrategia de migración

- **Objetivo:** habilitar trabajo local reversible y recuperación del estado anterior.
- **Dependencias:** Fase 00.
- **Tareas:** archivar el árbol previo; conservar los cambios no confirmados; crear ramas local de respaldo y rebuild; completar este plan; generar y verificar git bundle final; definir procedimiento para Supabase aislado y recuperación.
- **Criterios de aceptación:** el tar abre y contiene el código/configuración de proyecto sin secretos; las ramas apuntan a los commits esperados; git bundle pasa verificación; main y remoto no cambian; los cambios locales originales aparecen en la rama de respaldo.
- **Pruebas/evidencia:** SHA-256 del tar y bundle; git bundle verify; git status y refs; registro de project_ref anterior sin realizar escrituras.
- **Riesgos:** el respaldo de archivos omite .env.local y artefactos generados; Supabase nuevo puede tener costo; el MCP actual no puede crear proyectos.
- **Estado:** VERIFICADO el 2026-11-28. Tar extraído en prueba; bundle checkpoint posterior al diseño de Fase 04 verificado con refs main, backup y rebuild, y bundle inicial clonado en un directorio temporal.

### FASE 02 — Retiro controlado del dominio inmobiliario y limpieza

- **Objetivo:** quitar el producto antiguo de la compilación activa sin borrar su archivo histórico.
- **Dependencias:** Fase 01 VERIFICADA.
- **Tareas:** documentación y 26 migraciones legacy copiadas y comparadas en archive/real-estate; inventario de imports completado; rutas/features/APIs/assets anteriores retirados del árbol activo; README, AGENTS, docs, shell, E2E y package metadata renovados.
- **Criterios de aceptación:** no quedan páginas, APIs, textos de marca ni referencias inmobiliarias activas; no hay imports rotos; legacy se recupera desde rama/archivo; lockfile no cambia salvo razón documentada.
- **Pruebas/evidencia:** rg de términos y rutas legacy; lint, typecheck, tests y build; diff revisado por archivos eliminados.
- **Riesgos:** borrar módulos compartidos que sí sirven; migraciones antiguas aplicadas en otro proyecto no deben reescribirse ni reutilizarse.
- **Estado:** VERIFICADO el 2026-11-28. Commit local d4df80b; bundle actualizado incluye main, backup y rebuild. Lint, typecheck, 3 unitarias, build de 2 rutas, 2 E2E (incluye axe) y búsqueda en árbol activo pasan.

### FASE 03 — Arquitectura modular, diseño y layouts

- **Objetivo:** establecer los cimientos visuales y de dominio para Paradise Circular.
- **Dependencias:** Fase 02.
- **Tareas:** adaptar rutas y módulos por dominio; definir tokens semánticos centralizados, paleta natural, temas claro/oscuro/sistema, marca e identidad; construir layouts públicos, cuenta y admin, estados de carga/vacío/error y navegación responsive.
- **Criterios de aceptación:** colores de interfaz consumen tokens; navegación accesible y adaptable; no hay imágenes inmobiliarias ni acciones decorativas; arquitectura y decisiones quedan documentadas.
- **Pruebas/evidencia:** lint, typecheck, pruebas de componentes y Playwright de rutas/layouts; axe y teclado iniciales.
- **Riesgos:** incluir lógica de negocio en páginas o duplicar componentes; usar recursos sin licencia conocida.
- **Estado:** VERIFICADO el 2026-11-28. Lint, typecheck, 5 pruebas unitarias, build y 3 E2E; axe sin violaciones seleccionadas en temas claro/oscuro, keyboard skip y viewport móvil sin overflow. Los route groups auth/cuenta/admin aún no exponen páginas.

### FASE 04 — Esquema PostgreSQL, migraciones, RLS y Storage

- **Objetivo:** crear una base de dominio segura, versionada y reconstruible.
- **Dependencias:** Fase 03 VERIFICADA. Un project_ref nuevo y aislado se requiere antes de cualquier aplicación remota, no para validar localmente.
- **Tareas:** modelar entidades necesarias y cardinalidades; diseñar migraciones desde cero, constraints, índices, triggers y funciones transaccionales; RLS; buckets y policies separadas; seeds ficticios; tipos generados desde el esquema real. Esquema y Storage se aplican/reconstruyen localmente; tipos generados y prueba HTTP local ejecutada.
- **Criterios de aceptación:** reset local reconstruye el esquema; todas las tablas expuestas tienen RLS/policies justificadas; SECURITY DEFINER tiene search_path fijo y grants mínimos; objetos de identidad privados; ninguna migración apunta al proyecto antiguo.
- **Pruebas/evidencia:** `supabase db reset` y pgTAP local (2 archivos, 49 aserciones) pasaron; cubren grants/RLS, restricciones, metadata de Storage, buckets y aislamiento por UID. Smoke test HTTP local pasó upload/download, signed URL propietario y denegaciones entre dos cuentas; tipos generados; lint/typecheck y `db lint public` exit 0. El análisis de `storage` señaló funciones internas instaladas por Supabase que usan SQL dinámico. Pendientes: análisis de contenido/MIME y ejecución del workflow en GitHub.
- **Riesgos:** credenciales cruzadas entre ambientes, policies excesivas, datos reales en seeds o pérdida de historial. La revisión admin de identidad se implementará en Fase 06 con auditoría; no se concedió acceso directo.
- **Estado:** VERIFICADO localmente el 2026-11-28. ER inicial guardado en 3d3a9d3; dos migraciones locales para cinco tablas y tres buckets; pgTAP 49/49 y smoke test HTTP de Storage pasaron en una pila rootless Podman con `logflare,vector` excluidos. Tipos locales generados; lint/typecheck y linter `public` pasaron; YAML CI validado y comparación de tipos reproducida localmente. GitHub Actions aún no se ejecutó; no hay project_ref aislado ni cambios remotos. No aplicar en el ref previo.

### FASE 05 — Autenticación, CAPTCHA y perfiles

- **Objetivo:** implementar identidad, sesión, consentimiento y perfil seguro.
- **Dependencias:** Fase 04.
- **Tareas:** registro, confirmación, login/logout, recuperación/cambio de contraseña, SSR cookies, CAPTCHA nativo de Auth, guardas, perfil público/privado, bootstrap DB y consentimientos versionados. Implementado localmente.
- **Criterios de aceptación:** mensajes no enumeran usuarios; roles no dependen de metadata cliente; correo confirmado como requisito Auth; consentimientos validados y guardados atómicamente; correo oculto del perfil público; sesión verificada por servidor; rutas de retorno internas seguras; secretos no llegan al navegador. Verificados en pruebas locales y pgTAP.
- **Pruebas/evidencia:** lint, typecheck, 15 unitarias, build de 13 rutas, E2E Mailpit/Auth 4/4 escenarios PASS y uno SKIP por ejecución separada; CAPTCHA Always fail 1/1; pgTAP total de proyecto 65/65; `db lint public` sin errores. Detalle en PROGRESO.txt y docs/TESTING.md.
- **Riesgos:** SMTP y CAPTCHA de proyecto remoto no configurados; no se probó proveedor de correo externo ni MFA/admin. No habilitar operaciones comerciales con esta fase.
- **Estado:** hCaptcha reemplazó Turnstile. Registro, login y recuperación se verificaron con passcode oficial de pruebas mediante Supabase Auth local; el token falso se rechazó en E2E separado. La variable pública de site key existe en Vercel Production, pero Auth hCaptcha/SMTP remoto no se verificó. No afirmar que Auth Production funciona hasta comprobar configuración y smoke test autenticado.

### FASE 06 — Verificación INE y administración de solicitudes

- **Objetivo:** construir un flujo demostrable sin recopilar identificaciones auténticas.
- **Dependencias:** Fase 05.
- **Tareas:** estados, upload ficticio por fixture exacto, decodificación/reescritura, bucket privado, proxy no-cache, cola, MFA TOTP, decisiones inmutables, auditoría minimizada y purga.
- **Criterios de aceptación:** solo fixture ficticio en no-Production; acceso revisado en servidor con admin+AAL2, auditado antes/después y sin URL directa; no se guardan CURP/domicilio ni se usa OCR/biometría; decisiones no permiten auto-revisión.
- **Pruebas/evidencia:** 23 unitarias, 104 aserciones pgTAP, lint, typecheck, build local, CAPTCHA inválido y E2E local completo. HTTP local prueba denegación no-admin, cola bajo admin+AAL2, JPEG `no-store`, auditoría positiva y fail-closed sin bytes, decisión, borrado por Storage API, endpoint Cron sin/con secreto y purga real del objeto expirado.
- **Riesgos:** exposición de documentos; representación incorrecta de una revisión visual como autenticidad plena; revisión legal pendiente.
- **Auditoría local:** inicialmente el bucket aceptaba JPEG/PNG, 5 MiB y policy de dueño; el nuevo SQL elimina SELECT/INSERT cliente, baja a JPEG 4 MiB y crea solicitudes, documentos, revisiones y eventos. Nada remoto se consultó o modificó.
- **Implementación local:** migraciones `20261129011735`, `20261129014122` y `20261129015503`; fixture `FICTICIO` por SHA-256 exacto, Sharp JPEG, carga autenticada, cuenta demo, cola admin, TOTP, RPC AAL2, proxy auditado `no-store`, guard contra borrar metadata mientras exista el objeto y Cron de retención. Aplicadas incrementalmente sin reset; Auth se reinició con backup para leer TOTP.
- **Estado:** VERIFICADO LOCALMENTE el 2026-11-28. Solo procesa el fixture sintético en loopback; no se probó Auth/Storage/Cron remoto ni se recopilaron documentos reales. Evidencia en PROGRESO.txt y docs/TESTING.md. Sin despliegue, push ni cambios remotos.

### FASE 07 — Productos, categorías y publicaciones

- **Objetivo:** permitir que usuarios autorizados creen y administren artículos circulares.
- **Dependencias:** Fases 04 y 05; verificación para publicar según regla final.
- **Tareas:** categorías, publicaciones, estados comercial/físico separados, borrador, CRUD, imágenes privadas con lectura autorizada, reordenamiento, precio e historial, moderación, denuncias y archivo.
- **Criterios de aceptación:** validación servidor, propiedad y permisos; límites de publicación/imagen; política actual aceptada antes de moderación; reserva/venta solo desde las transacciones de Fase 10; cierres externos no contabilizados como pagos Paradise.
- **Pruebas/evidencia:** CRUD, duplicación, archivo, imágenes, preview privado, historial, moderación, política de artículos prohibidos y propiedad ajena. pgTAP, E2E y build locales.
- **Riesgos:** archivos maliciosos, objetos huérfanos, cambios históricos inconsistentes, apelaciones/retención y revisión legal pendiente.
- **Estado:** VERIFICADO LOCALMENTE (2026-11-29). CRUD, duplicar como borrador, archivo, imágenes WebP saneadas, preview privada, historial de precio, política versionada, RLS, Storage, moderación admin+AAL2 y denuncias probados en la pila local. `supabase test db` 6 archivos/245 aserciones; Vitest 10 archivos/38 pruebas; lint/typecheck/build con 27 rutas pasan; E2E 5 PASS/1 SKIP intencional. `db lint public` sin errores y con tres advertencias `extra` existentes en RPCs de imagen. No se aplicó al proyecto remoto y la política requiere revisión profesional. Reserva/venta espera Fase 10; catálogo y acceso a reportes desde ficha esperan Fase 08.

### FASE 08 — Marketplace, filtros, búsqueda, favoritos y ubicación

- **Objetivo:** ofrecer descubrimiento paginado con datos reales.
- **Dependencias:** Fase 07.
- **Tareas:** portada, catálogo, búsqueda de PostgreSQL, categorías, precio, condición, circularidad, vendedor verificado, ubicación municipal, fecha de publicación, ordenamiento, paginación, favoritos y proximidad aproximada autorizada.
- **Criterios de aceptación:** no simular catálogo cuando esté vacío; coordenadas privadas no se exponen; filtros combinables y URLs comprensibles; queries usan índices y no tienen N+1.
- **Pruebas/evidencia:** integración de filtros/búsqueda/fechas, límites de día local, paginación, privacidad de ubicación, rendimiento de consultas y E2E.
- **Riesgos:** fuga de domicilio exacto y resultados fabricados por fixtures en producción.
- **Estado:** VERIFICADO LOCALMENTE (2026-11-29). Catálogo, búsqueda española indexada, filtros combinables por fecha, ficha, favoritos y búsqueda por radio optativa. Diez archivos pgTAP/324 aserciones; Vitest 14 archivos/56 pruebas; lint, typecheck, build de 30 rutas y E2E local 6 PASS/1 SKIP. RLS limita favoritos y ubicación aproximada al dueño; PostGIS/GiST usa puntos redondeados y la RPC pública nunca devuelve coordenadas. La ubicación del visitante requiere acción y permiso del navegador, se conserva en memoria de la página y no se persiste ni va en URL. Sin verificación remota, push ni deploy.

### FASE 09 — Mensajería, Realtime y notificaciones

- **Objetivo:** permitir conversaciones seguras asociadas a un producto.
- **Dependencias:** Fases 05, 07 y 08.
- **Tareas:** participantes, conversaciones, mensajes, lectura/no leído, bloqueo/denuncia, Realtime y avisos privados por mensaje. La integración de ofertas en el hilo depende de la máquina comercial de Fase 10.
- **Criterios de aceptación:** solo participantes autorizados leen/escriben; admin no puede explorar mensajes indiscriminadamente; abuso limitado y eventos auditados minimizando contenido; avisos sin texto de mensaje, legibles por su destinatario y con marcado leído controlado.
- **Pruebas/evidencia:** RLS con tercero, permisos por participante, realtime aislado, rate limit y notificaciones.
- **Riesgos:** fuga cross-tenant, spam o retención de contenido innecesaria.
- **Decisión de diseño (2026-11-29):** conversación única por publicación/comprador con seller y título snapshot; dos participantes inmutables; mensajes append-only y escritura exclusivamente por RPC autenticadas con elegibilidad, bloqueo, límite de envío DB e idempotencia; RLS por participante en REST y topic `conversation:<uuid>` privado para Postgres Changes. El administrador no obtiene acceso general. Cursor de lectura/archivo por usuario. Reportes no copian contenido; su revisión queda en fases administrativas posteriores.
- **Estado:** VERIFICADO LOCALMENTE — mensajería, avisos, RLS/RPC y bandejas (cuatro migraciones F09, 423 checks pgTAP); E2E focal y regresión completa posterior a avisos PASS 7/SKIP 1 intencional. Build, lint, typecheck y 61 pruebas Vitest pasan. Sin verificación remota. Las ofertas en conversación quedan para Fase 10. Revisión administrativa de reportes se integrará en fase administrativa con acceso justificado.

### FASE 10 — Ofertas, reservas y transacciones

- **Objetivo:** convertir una oferta aceptada en una reserva y transacción atómicas.
- **Dependencias:** Fases 07 y 09.
- **Tareas:** ofertas/contraofertas y expiración materializada, snapshots comerciales, reserva atómica, historial, cancelación antes del pago y cierre externo. Los estados posteriores al pago, entrega y finalización se habilitan con F11.
- **Criterios de aceptación implementados:** no autocompra; una sola reserva por artículo; importes/vendedor/comprador/moneda/estado determinados por servidor y DB; repetición idempotente; cierre externo separado de pago/comisión; RLS participante y transición autorizada.
- **Pruebas/evidencia:** 12 archivos pgTAP/497 checks; E2E local de dos sesiones, aceptación concurrente y cancelación/cierre; lint, typecheck, Vitest, build y regresión local. Mismas cinco migraciones aplicadas a Production y listadas por MCP/CLI; índices nuevos verificados remotamente.
- **Riesgos y pendientes:** la operación queda en `pending_payment`; cobro simulado, reembolso, entrega y finalización no están implementados y no se deben representar como disponibles. No hay notificación in-app para ofertas; la interfaz no afirma enviarla. Vercel no está desplegado.
- **Estado:** IMPLEMENTADO (esquema, RPC, DAL/UI, alcance pre-pago y cierre externo verificados en local; migraciones aplicadas en Production). El ciclo post-pago continúa en F11 y siguientes.

### FASE 11 — Pagos simulados y comisiones

- **Objetivo:** demostrar estados financieros sin cobrar dinero real.
- **Dependencias:** Fase 10.
- **Tareas:** proveedor simulado, pagos exitosos/rechazados/pendientes, idempotencia, eventos duplicados, reembolso, tasa inicial versionada del 10%, snapshot de tasa y ledger compensatorio; integrar acciones y UI del ciclo de compra.
- **Criterios de aceptación:** servidor/base calcula moneda menor entera o decimal exacto; no usa tarjeta real; estados confirmados por backend; bruto, comisión cobrada, ingreso simulado/real, reembolso y neto separados.
- **Pruebas/evidencia:** pgTAP prueba redondeo half-up exacto, eventos duplicados, idempotencia, reintentos, cambio de tarifa, balance del ledger, compensación/refund y estados autorizados; E2E local prueba pendiente→éxito, entrega, finalización y reembolso previo a entrega.
- **Riesgos:** confundir simulación con ingreso o presentar custodia/escrow inexistente.
- **Estado:** IMPLEMENTADO Y VERIFICADO LOCALMENTE — pgTAP 13 archivos/581 checks; Vitest 18 archivos/78 pruebas; lint/typecheck/build; E2E completo 9 PASS/1 SKIP intencional. Esquema aplicado incrementalmente a Paradise Production y comprobado con MCP de solo lectura; cero datos financieros/Auth de negocio. Sin cobros reales, fixtures remotos, push o deploy. MCP asignó versiones distintas a los prefijos de migración local; contemplarlo antes de una futura operación CLI linked. Commit local `8b77bd0`.

### FASE 12 — Opiniones, reputación e historial comercial

- **Objetivo:** derivar reputación de transacciones reales completadas.
- **Dependencias:** Fase 10.
- **Tareas:** reseñas comprador/vendedor, publicación con periodo/regla anti-represalia, respuesta, reporte, moderación, estadísticas e historial privado.
- **Criterios de aceptación:** solo participantes de transacción completada opinan una vez; promedios no editables; compras verificadas y reglas de edición visibles.
- **Pruebas/evidencia:** reseña ajena, repetida, propia, transacción inválida, promedio y moderación.
- **Riesgos:** reseñas manipuladas y divulgación de actividad privada.
- **Estado:** VERIFICADO — cuatro migraciones forward-only añaden RLS, RPC, auditoría, publicación doble ciego, respuesta única, reportes, moderación AAL2 sin conflictos, conteos agregados de compras/ventas y estadísticas minimizadas. DAL/acciones/UI conectan el hilo de compra, perfil, historial privado `/cuenta/operaciones` y `/admin/resenas`. PgTAP 14 archivos/642 aserciones; Vitest 19/82; lint/typecheck/build pasan. La regresión E2E final después del historial privado pasó 9/1 SKIP intencional y el E2E focal de pagos posterior pasó 1/1. Una ejecución completa emitió una vez el log no fatal `The destination stream closed early` tras ofertas; no se reprodujo en la prueba focal y queda registrada como observación. MCP aplicó las cuatro migraciones a `fqrzfulabbjvcdusrvhu` y verificó historial, 37 tablas públicas con RLS, vistas/grants y conteos sin escritura de negocio. La paridad se verificó por nombres/esquema; MCP asignó timestamps diferentes a los cuatro archivos locales.

### FASE 13 — Panel administrativo integral

- **Objetivo:** proveer herramientas administrativas delimitadas y auditables.
- **Dependencias:** Fases 04–12 según módulo.
- **Tareas:** dashboard, usuarios, verificaciones, publicaciones, ventas, finanzas, sostenibilidad/configuración, permisos granulares y auditoría.
- **Criterios de aceptación:** mínimo privilegio, MFA para acciones sensibles, separación de funciones donde exista conflicto; admin no se aprueba a sí mismo; sin acceso general a mensajes/documentos; CSV minimizado.
- **Pruebas/evidencia:** matriz de permisos negativa/positiva, auditoría, MFA, self-review y exportación.
- **Riesgos:** escalamiento, acciones financieras unilaterales y exposición excesiva.
- **Estado:** IMPLEMENTADO — módulos principales de cuentas, bitácora, permisos, finanzas, categorías, identidad pública, límite de fotos y catálogo ambiental. `/admin/sostenibilidad` requiere admin global+AAL2 y revisión independiente. La matriz extensa de aceptación, historial financiero detallado y pruebas autenticadas en Production quedan pendientes; no se presentan como VERIFICADOS. El propietario priorizó completar el flujo escolar y backend con pruebas focales antes de esos pulidos.

### FASE 14 — Impacto ambiental

- **Objetivo:** calcular impacto explicable y sin doble conteo.
- **Dependencias:** Fases 10 y 12; fuente metodológica revisada.
- **Tareas:** catálogo versionado de factores con fuentes, unidad, vigencia, alcance e incertidumbre; eventos elegibles; agregaciones personal/colectiva/categoría/mes; insignias basadas en actividad real.
- **Criterios de aceptación:** métricas sin fuente muestran no disponible; estimación y demostración están etiquetadas; cancelaciones/reembolsos se ajustan; un evento computa una vez.
- **Pruebas/evidencia:** factores versionados, doble conteo, reversión y categorías sin factor.
- **Riesgos:** afirmaciones ambientales no sustentadas o falsa equivalencia con producción evitada.
- **Estado:** EN PROGRESO — el catálogo administrativo existe; los resúmenes públicos/personales agrupan transacciones completadas sin doble conteo. El E2E local de transacción ahora verifica compra/venta personal y 2,500 g declarados tras la finalización; peso sigue siendo actividad reportada, mientras CO₂/agua/residuos no están disponibles. La revisión metodológica decidió no importar factores genéricos de EPA ni extrapolar un caso sueco al marketplace en México. Faltan factores y eventos solo si aparece fuente/modelo compatible con México.

### FASE 15 — Reportes, disputas, privacidad y endurecimiento

- **Objetivo:** resolver abuso y obligaciones de privacidad con trazabilidad.
- **Dependencias:** Fases 05–14.
- **Tareas:** bloqueos, reportes, disputas y evidencia privada, eliminación/exportación de datos, cierre de cuenta, retención, rate limit, CSP, cabeceras, manejo de errores y auditoría.
- **Criterios de aceptación:** derechos y flujos documentados; evidencia sensible protegida; admin accede por caso justificado; textos legales marcados borrador hasta revisión profesional.
- **Pruebas/evidencia:** IDOR, límites, XSS/CSRF aplicables, acceso a evidencia, exportación y eliminación/anonimización.
- **Riesgos:** política legal no revisada, retener más datos de los necesarios.
- **Estado:** EN PROGRESO — reportes, bloqueos y disputas privadas tienen flujos funcionales; exportación JSON propia y avisos in-app están implementados. El titular puede confirmar cierre con `CERRAR`; el backend bloquea operaciones pendientes, cierra cuenta, anonimiza perfil, archiva publicaciones, redacta mensajes, elimina assets con servicio server-only y aplica Auth soft-delete. Admin+AAL2 puede reintentar una solicitud en proceso. PgTAP local focal 20/20, typecheck/lint/build PASS. Migraciones todavía solo locales; el servicio real de Storage/Auth Admin no se ejercitó y no se procesaron usuarios remotos. Evidencia privada adjunta y revisión legal siguen pendientes.

### FASE 16 — Analítica, gráficos, reportes y exportaciones

- **Objetivo:** producir indicadores administrativos reproducibles.
- **Dependencias:** Fases 11–15.
- **Tareas:** métricas por periodo/estado/categoría, conversión, estadísticas ambientales, comisiones, export CSV y controles de acceso.
- **Criterios de aceptación:** métricas distinguen bruto, ingreso y simulación; filtros reflejan consulta de servidor; export no filtra datos sensibles ni elude permisos.
- **Pruebas/evidencia:** reconciliación con transacciones, agregaciones por periodo y autorización CSV.
- **Riesgos:** números no conciliados o identificadores personales innecesarios.
- **Estado:** EN PROGRESO — el dashboard muestra ventas internas y volumen bruto por periodo/categoría, más ratio ventas internas completadas/solicitudes de detalle con contadores agregados por listing/hora UTC y sin identificar visitantes. pgTAP focal comprobó 1 venta / 2 vistas = 50%, grants, RLS y autorización. Falta completar otros filtros/reportes y reconciliación integral. El ratio no son compradores únicos ni atribución individual.

### FASE 17 — Responsive, SEO, PWA, accesibilidad y rendimiento

- **Objetivo:** pulir la experiencia de producción con mediciones comprobables.
- **Dependencias:** flujos públicos y privados principales.
- **Tareas:** metadata/OG/canonical/sitemap/robots/schema, PWA cuando aporte valor, optimización de imágenes, caché privada segura, reduced-motion, teclado, contraste y responsive.
- **Criterios de aceptación:** WCAG AA en rutas objetivo; privadas no indexadas ni cacheadas públicamente; sin scroll horizontal injustificado; resultados Lighthouse/axe informados con dispositivo y fecha.
- **Pruebas/evidencia:** Playwright, axe, Lighthouse, navegador móvil/escritorio y pruebas de foco.
- **Riesgos:** caché de datos privados, afirmar puntuaciones sin medición o dependencia innecesaria.
- **Estado:** EN PROGRESO — metadata base, canonical por ruta pública, sitemap estático y robots con bloqueo de rutas privadas implementados; `manifest.webmanifest` define identidad es-MX, color del tema e iconos de 192/512. No se habilitó caché offline para no almacenar sesiones y contenido privado. Falta smoke del deployment actualizado, auditoría de responsive/accesibilidad y mediciones Lighthouse.

### FASE 18 — Pruebas integrales, seguridad y corrección

- **Objetivo:** verificar el flujo de aceptación extremo a extremo en ambiente aislado.
- **Dependencias:** Fases 04–17.
- **Tareas:** unitarias, integración, RLS, concurrencia, seguridad y E2E para visitante → auth → verificación ficticia → publicación → búsqueda → conversación → oferta → pago simulado → entrega → reseñas → impacto → administración.
- **Criterios de aceptación:** lint/typecheck/build y suite relevante pasan; flujo íntegro sin mocks de integraciones que se declaran reales; ningún acceso cruzado a datos privados; defectos críticos corregidos.
- **Pruebas/evidencia:** reportes de CI local/remoto disponible, matriz RLS, pruebas SQL y capturas/logs sin PII.
- **Riesgos:** pruebas conectadas a producción, falsos positivos por mocks o salida incompleta.
- **Estado:** EN PROGRESO — el E2E local `payments.spec.ts` recorre compra, mensajes, oferta, reserva, pago simulado, entrega, finalización, reseñas y participación ambiental personal (1 PASS/19.2 s), usando solo Supabase loopback. Faltan comprobación dentro del mismo flujo de métricas admin y la matriz restante de F18; no representa prueba remota de Auth/SMTP ni pago real. Como preauditoría se revisaron las vistas públicas `SECURITY DEFINER` y RPC con ejecución anon; un hallazgo del distintivo de categoría se corrigió con migración forward-only. Suite local completa anterior: 22 archivos/1,062 aserciones PASS; revisar nuevamente al cierre.

### FASE 19 — Despliegue autorizado, documentación final y entrega

- **Objetivo:** publicar solo después de validación y autorización expresa del propietario.
- **Dependencias:** Fase 18 VERIFICADA y variables separadas por ambiente.
- **Tareas:** revisar CI, permisos de GitHub, proyecto Vercel correcto, preview aislado, Auth URLs, secretos, rollback y observabilidad; publicar bloques funcionales verificados por fast-forward a `main` según la autorización del propietario y comprobar el deployment automático; entregar guías y pendientes.
- **Criterios de aceptación:** preview comprobada y sin acceso de escritura a producción; deployment Ready verificado por MCP/CLI; rutas críticas comprobadas; plan de rollback probado; changelog y guías actualizados.
- **Pruebas/evidencia:** logs de deployment, smoke checks, estado de Auth y configuración por ambiente sin revelar secretos.
- **Riesgos:** despliegue al proyecto inmobiliario, exposición de secretos o costos no autorizados.
- **Estado:** PENDIENTE. El commit `2a0cbe6` está publicado y su deployment Production está `READY`; se comprobaron `/robots.txt` y `/sitemap.xml` HTTP 200. Smoke autenticado, configuración remota Auth/SMTP, separación Preview y plan de rollback probado siguen pendientes.

## Puertas de salida y decisiones pendientes

1. Fase 01 solo cierra con archivo tar, backup de refs, branch rebuild y git bundle final comprobados.
2. Para la base principal, el propietario eligió el proyecto existente `fqrzfulabbjvcdusrvhu` y autorizó su reemplazo el 2026-11-29. El esquema circular se sincronizó incrementalmente hasta F11 (34 tablas públicas con RLS); Auth reporta 0 usuarios y Storage conserva 18 objetos legacy. Preview y pruebas remotas deben usar un ambiente separado de Production.
3. Antes de desplegar previews, crear Supabase aislado para Preview y configurar Vercel sin variables/keys de producción.
4. Fase 06 está verificada localmente con documentos ficticios. Antes de aceptar identificaciones reales, finalizar política profesional de privacidad/retención, revisar controles y obtener autorización independiente.
5. Fase 11 se mantiene simulada hasta autorización independiente para un proveedor y operación real.
6. El propietario autorizó el reset de Supabase indicado en el punto 2. Push a GitHub, cambios de configuración/despliegue de Vercel y cualquier cobro real requieren autorización propia.

## Referencias de continuidad

- Estado y evidencia del día: PROGRESO.txt.
- Decisiones de arquitectura: docs/DECISIONS.md (pendiente Fase 03).
- Enlaces de fase: docs/ARCHITECTURE.md, DATABASE.md, SECURITY.md, API.md, DEPLOYMENT.md, TESTING.md, ENVIRONMENTAL_IMPACT.md, PAYMENTS_AND_COMMISSIONS.md, PRIVACY.md, ADMIN_GUIDE.md y USER_GUIDE.md se actualizarán por fase.
