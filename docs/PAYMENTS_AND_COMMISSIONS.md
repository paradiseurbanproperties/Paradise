# Pagos y comisiones

## Estado

Fase 11 EN PROGRESO (2026-11-29). La auditoría local confirmó que aún no existen tablas ni lógica de pagos/comisiones. No se ha creado una migración F11 ni se cambiaron servicios remotos. La versión académica seguirá usando exclusivamente un simulador server-only; no aceptará ni guardará tarjetas, cuentas bancarias, webhooks o datos de pago reales.

## Regla de negocio prevista

La tasa inicial prevista es 10% del precio acordado. La tasa y los importes se calcularán en servidor o base de datos, se registrarán como snapshot y usarán unidades monetarias menores enteras o decimal exacto. El historial de una transacción no cambiará si la tasa futura cambia.

Se distinguirán volumen bruto, comisión calculada, comisión efectivamente cobrada, ingreso simulado/real, neto del vendedor, costos, reembolsos e impuestos. Un pago simulado no es dinero recibido y Paradise no ofrece custodia ni escrow.

## Contrato en diseño — Fase 11

- La tarifa inicial propuesta para la primera regla versionada es 1,000 puntos base (10%). No habrá interfaz de administración de tarifa en F11; esa capacidad pertenece al panel administrativo. Cada transacción interna debe fijar su tasa, base, comisión y neto al crearse, de modo que un cambio futuro no reescriba historial.
- Las cantidades se guardan en unidades menores (`bigint` centavos MXN) y la comisión redondea al centavo más cercano, mitad hacia arriba: `(base_minor * rate_bps + 5000) / 10000` usando división entera.
- El modo se conserva explícitamente como `simulated`; no se infiere que un estado `succeeded` represente dinero cobrado. Reportes y ledger separarán importes simulados de importes reales (que serán cero/no disponibles en F11).
- El navegador solo podrá solicitar un escenario de prueba mediante una Server Action autenticada. El servidor verificará que la persona sea comprador de la transacción; una rutina protegida recalculará montos, validará máquina de estados y registrará evento idempotente. No se concederán INSERT/UPDATE directos a los roles de cliente.
- Los intentos registrarán escenarios exitoso, rechazado, pendiente, cancelado y error inesperado; se debe poder resolver un intento pendiente y permitir otro intento tras fallo/cancelación. Eventos duplicados no duplicarán transiciones ni asientos.
- La devolución simulada deberá estar limitada a pagos simulados exitosos y operaciones todavía elegibles; el backend marcará la transacción como reembolsada, emitirá entradas compensatorias que balancean el evento original y devolverá la publicación según elegibilidad. Nunca habrá una transferencia real que revertir.
- El ledger será append-only. Cada evento de pago exitoso o reembolso tendrá asientos simulados balanceados, con ID de evento único. Un asiento compensatorio referencia el asiento original; no se editarán ni eliminarán filas financieras.
- El diseño aún debe validarse contra restricciones existentes de `transactions`, acceso del actor y flujo de acciones antes de crear una migración local.

Cobros reales requieren autorización independiente y revisión del proveedor, conciliación y obligaciones aplicables.
