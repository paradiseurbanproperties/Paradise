# Impacto ambiental

## Estado

El backend ofrece `get_circular_impact_summary()` con conteos reales de transacciones internas completadas, artículos clasificados como reutilizados o restaurados y agrupaciones por categoría y mes UTC. La consulta usa el snapshot de la venta y el evento de finalización, por lo que cada transacción cuenta una vez; cierres externos, cancelaciones y reembolsos quedan fuera. En Production los conteos verificados son cero. `/impacto` muestra estos datos, o un estado no disponible si falla la consulta.

`get_my_circular_impact_summary()` agrega compras y ventas completadas de la sesión actual sin permitir consultar otra cuenta; `/cuenta/impacto` presenta esos conteos como participación personal. La suma de participaciones de compradores y vendedores no equivale al total colectivo, pues ambos participan en una misma transacción.

`/admin/sostenibilidad` permite capturar y revisar factores versionados con fuente, metodología, alcance e incertidumbre, pero el catálogo remoto inicia vacío. No se han aprobado factores: CO₂, agua, residuos y materiales recuperados siguen no disponibles. No se han creado eventos ambientales estimados.

## Metodología requerida

Cada factor futuro debe registrar categoría, indicador, unidad, valor, fuente y URL, metodología, alcance, vigencia, incertidumbre y responsable. Si falta respaldo, el indicador debe mostrarse como no disponible.

Los eventos elegibles se aplicarán una sola vez por transacción conforme a metodología documentada. Cancelaciones, reembolsos y correcciones generan reversión o ajuste auditable. Las cifras estimadas se etiquetan como estimaciones; no equivalen automáticamente a producción evitada.

No inventar factores científicos ni atribuir impactos sin evidencia.

## Peso declarado de artículos circulados (2026-11-30)

Las ventas internas completadas suman el `weight_grams` opcional del snapshot comercial. El total público cuenta cada transacción una vez; los paneles privados muestran la participación de comprador y vendedor en ese mismo peso y no deben sumarse entre sí. La respuesta distingue el número de artículos con peso y devuelve `null` si no hay pesos declarados. Es un dato aproximado reportado por el vendedor; no mide residuos evitados, agua ni emisiones. Los cierres externos y transacciones sin completar se excluyen. Migración local `20261130080002`, remota `20261130080112`.
