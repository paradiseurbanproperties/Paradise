# Pagos y comisiones

## Estado

Fase 11 IMPLEMENTADA Y VERIFICADA LOCALMENTE (2026-11-29). El esquema financiero está aplicado al proyecto Paradise Production (`fqrzfulabbjvcdusrvhu`); el proveedor simulado, las Server Actions y el panel de conversación pasaron pgTAP, Vitest, lint/typecheck, build y la regresión E2E local. La prueba completa registró 9 PASS/1 SKIP intencional. No se aceptan ni guardan tarjetas, cuentas bancarias, webhooks o datos de pago reales.

## Regla de negocio vigente para la demostración

La tasa inicial prevista es 10% del precio acordado. La tasa y los importes se calcularán en servidor o base de datos, se registrarán como snapshot y usarán unidades monetarias menores enteras o decimal exacto. El historial de una transacción no cambiará si la tasa futura cambia.

Se distinguirán volumen bruto, comisión calculada, comisión efectivamente cobrada, ingreso simulado/real, neto del vendedor, costos, reembolsos e impuestos. Un pago simulado no es dinero recibido y Paradise no ofrece custodia ni escrow.

## Contrato implementado en base de datos — Fase 11

- La tarifa inicial propuesta para la primera regla versionada es 1,000 puntos base (10%). No habrá interfaz de administración de tarifa en F11; esa capacidad pertenece al panel administrativo. Cada transacción interna debe fijar su tasa, base, comisión y neto al crearse, de modo que un cambio futuro no reescriba historial.
- Las cantidades se guardan en unidades menores (`bigint` centavos MXN) y la comisión redondea al centavo más cercano, mitad hacia arriba: `(base_minor * rate_bps + 5000) / 10000` usando división entera.
- El modo se conserva explícitamente como `simulated`; no se infiere que un estado `succeeded` represente dinero cobrado. Reportes y ledger separarán importes simulados de importes reales (que serán cero/no disponibles en F11).
- La base de datos expone `process_simulated_payment` y `refund_simulated_payment` exclusivamente a `service_role`; las tablas financieras no conceden escritura directa al cliente ni al rol de servicio. Las Server Actions de la app aún deben revalidar usuario/propiedad y usar el helper server-only.
- Los intentos soportan éxito, rechazo, pendiente, cancelación y error inesperado. El mismo `client_request_id` resuelve un intento pendiente; tras fallo/cancelación se permite un intento nuevo, con tope de cinco por hora. Eventos duplicados son idempotentes.
- `mark_market_transaction_delivered` (vendedor) y `complete_market_transaction` (comprador) avanzan la máquina de estados. La devolución es solo simulada, full-only, idempotente y previa a entrega; produce asientos compensatorios y puede reabrir la publicación según elegibilidad.
- `financial_ledger` es append-only y balanceado por evento. Pago exitoso registra clearing simulado, neto del vendedor y comisión; reembolso agrega importes compensatorios enlazados a los originales. Ningún asiento se presenta como dinero recibido.
- Migraciones locales: `20261129222057_simulated_payments_commissions.sql`, `20261129223525_extend_transaction_statuses_for_simulated_payments.sql`, `20261129223610_keep_simulated_payment_timestamps_monotonic.sql`. Las tres se aplicaron localmente; pgTAP pasó 13 archivos/581 aserciones. MCP aplicó el mismo SQL a remoto y generó versiones `20261129223859`, `20261129223900`, `20261129223901` con nombres correspondientes; considerar la diferencia de prefijos ante futuras operaciones CLI.
- Remoto verificado: siete tablas financieras con RLS; comisión inicial de 1,000 bps; 0 usuarios Auth, transacciones, pagos, comisiones o ledger; 13 categorías. No se ejecutaron pagos ni fixtures en remoto. El E2E local prueba el ciclo simulado y limpia todos sus fixtures.

## Integración local de aplicación

- `src/features/payments/provider.ts` implementa la interfaz académica `PaymentProvider`; no realiza llamadas externas ni procesa secretos de pago.
- `src/features/payments/actions.ts` reautentica cada acción, consulta la transacción con RLS y verifica el rol participante antes de delegar al RPC apropiado. La service role vive solo en `server-only`; el actor sale de `auth.getUser()`, nunca del formulario.
- El panel de conversación muestra tasa/commission snapshot, monto calculado y neto estimado; permite resolver un intento pendiente con la misma clave idempotente, solicitar un reembolso simulado antes de entrega, marcar entrega como vendedor y completar como comprador.
- Vitest cubre escenarios admitidos y UUIDs; pgTAP local pasa 13 archivos/581 checks; E2E local prueba éxito, pendiente, entrega, finalización y devolución con dos usuarios ficticios. No valida un proveedor real ni el comportamiento de la app en Vercel.

Cobros reales requieren autorización independiente y revisión del proveedor, conciliación y obligaciones aplicables.

## Panel financiero administrativo

`/admin/finanzas` conserva los filtros de fecha, estado, canal, categoría y texto. El resumen muestra cuatro indicadores prioritarios; los desgloses visuales comparan el volumen de ventas internas completadas por categoría y vendedor y la lista de recientes toma las últimas filas devueltas por el mismo reporte. El detalle tabular y la exportación CSV siguen disponibles debajo.

Las barras no son una serie por fecha: el reporte no devuelve esa serie para sus filtros actuales. Los cierres externos permanecen en indicadores secundarios como importes declarados por vendedores y no cobrados por Paradise. Las comisiones y el ledger son simulados; no representan ingreso recibido. No se agregaron datos ni consultas financieras nuevas para construir esta vista.
