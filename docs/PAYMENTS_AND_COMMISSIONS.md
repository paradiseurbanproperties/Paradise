# Pagos y comisiones

## Estado

No hay pagos ni comisiones implementados. La primera versión académica usará exclusivamente un proveedor simulado; no acepta ni guarda tarjetas o datos bancarios reales.

## Regla de negocio prevista

La tasa inicial prevista es 10% del precio acordado. La tasa y los importes se calcularán en servidor o base de datos, se registrarán como snapshot y usarán unidades monetarias menores enteras o decimal exacto. El historial de una transacción no cambiará si la tasa futura cambia.

Se distinguirán volumen bruto, comisión generada, comisión efectivamente cobrada, ingreso simulado/real, neto del vendedor, costos, reembolsos e impuestos. Un pago simulado no es dinero recibido y Paradise no ofrece custodia ni escrow.

Cobros reales requieren autorización independiente y revisión del proveedor, conciliación y obligaciones aplicables.
