# Pagos y comisiones

Paradise registra estados internos de operaciones. No integra proveedores financieros, no solicita datos bancarios ni procesa cargos o transferencias.

## Flujo de una operación

El comprador puede confirmar el precio publicado desde el checkout, o el vendedor puede aceptar una oferta. Ambas rutas crean una reserva y una transacción con el método interno preconfigurado. No hay selección de proveedor ni captura de datos bancarios. La transacción queda en «Fondos retenidos» hasta que el comprador confirma la recepción y pasa a «Pago liberado».

El checkout requiere una cuenta activa, correo confirmado e identidad aprobada. Al abrir una reclamación, las transiciones de entrega, liberación y reembolso quedan bloqueadas. Solo un administrador global con MFA AAL2 puede resolver el caso liberando la operación o registrando el reembolso. Ambos resultados actualizan el historial de transacciones y notifican a las partes.

El historial privado de cuenta muestra compras y ventas; las operaciones negociadas conservan su historial en la conversación. Al completar una venta, el neto del vendedor se acredita en su cartera interna. Las ventas completadas antes de esta función no se acreditan retroactivamente.

El vendedor puede registrar una solicitud de retiro por un importe disponible. La solicitud reserva el saldo hasta que el vendedor la cancele o un administrador la rechace, lo que devuelve el importe al disponible. No hay datos bancarios, proveedor de pagos ni acción para enviar una transferencia. El saldo y las solicitudes son registros internos, no dinero recibido, custodiado o transferible fuera de Paradise.

## Cálculo de comisiones

La tasa inicial configurada es 10%. La aplicación calcula la comisión en centavos de MXN, redondea con mitad hacia arriba y guarda la tasa e importes como snapshot de la operación. Cambiar una tasa afecta operaciones futuras, no el historial.

El registro interno distingue clearing, comisión de la plataforma y neto del vendedor como valores de referencia. Los reembolsos crean asientos compensatorios; no reescriben los originales. Estos importes no representan dinero cobrado ni liquidado.

Paradise distingue las operaciones internas de los cierres externos declarados por el vendedor. Un cierre externo no tiene comprador de Paradise, pago ni comisión cobrada.

## Panel de finanzas

`/admin/finanzas` requiere administración global y MFA AAL2. Resume operaciones e importes de referencia; desglosa ventas internas completadas por categoría y vendedor. Los filtros también aplican a la lista reciente, la tabla completa y la exportación CSV. `/admin/disputas` incluye el importe y el estado de las reclamaciones abiertas y las dos resoluciones permitidas. `/admin/cartera` permite revisar solicitudes pendientes y rechazarlas para devolver el saldo; no realiza pagos.

Los importes de cierre externo son declaraciones del vendedor. No se presentan como ventas pagadas ni como ingresos de Paradise.

## Operaciones financieras reales

Los cobros reales requieren autorización independiente, una integración de proveedor, conciliación, medidas contra fraude y revisión de obligaciones aplicables. Este flujo interno no debe ampliarse para representar cobros reales sin esas decisiones previas.
