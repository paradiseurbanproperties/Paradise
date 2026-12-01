# Pagos y comisiones

Paradise registra operaciones de demostración. No conecta una pasarela, no cobra tarjetas y no transfiere dinero.

## Flujo de una operación

Una oferta aceptada puede crear una reserva y una transacción. El comprador inicia un intento de pago simulado; después, vendedor y comprador registran entrega y finalización desde la conversación. Los estados se validan en servidor y PostgreSQL.

Las respuestas exitosas y los reembolsos permanecen etiquetados como simulados. No los presentes como fondos recibidos, liquidados o custodiados por Paradise.

## Cálculo de comisiones

La tasa inicial configurada es 10%. La aplicación calcula la comisión en centavos de MXN, redondea con mitad hacia arriba y guarda la tasa e importes como snapshot de la operación. Cambiar una tasa afecta operaciones futuras, no el historial.

El ledger distingue clearing simulado, comisión de la plataforma y neto del vendedor. Los reembolsos simulados crean asientos compensatorios; no reescriben los originales.

Paradise distingue las operaciones internas de los cierres externos declarados por el vendedor. Un cierre externo no tiene comprador de Paradise, pago ni comisión cobrada.

## Panel de finanzas

`/admin/finanzas` requiere administración global y MFA AAL2. Resume volumen, ventas y comisiones simuladas; desglosa ventas internas completadas por categoría y vendedor. Los filtros también aplican a la lista reciente, la tabla completa y la exportación CSV.

Los importes de cierre externo son declaraciones del vendedor. No se presentan como ventas pagadas ni como ingresos de Paradise.

## Operaciones financieras reales

Cobros reales requieren autorización independiente, una integración de proveedor, conciliación, medidas contra fraude y revisión de obligaciones aplicables. No añadas esos flujos como una extensión del modo simulado.
