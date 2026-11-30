# Impacto ambiental

## Estado

El backend ya ofrece `get_circular_impact_summary()` con conteos reales de transacciones internas completadas, artículos clasificados como reutilizados o restaurados y agrupaciones por categoría y mes UTC. La consulta usa el snapshot de la venta y el evento de finalización, por lo que cada transacción cuenta una vez; cierres externos, cancelaciones y reembolsos quedan fuera. En Production los conteos verificados son cero. Todavía no hay una página pública conectada a esta RPC.

`/admin/sostenibilidad` permite capturar y revisar factores versionados con fuente, metodología, alcance e incertidumbre, pero el catálogo remoto inicia vacío. No se han aprobado factores: CO₂, agua, residuos y materiales recuperados siguen no disponibles. No se han creado eventos ambientales estimados.

## Metodología requerida

Cada factor futuro debe registrar categoría, indicador, unidad, valor, fuente y URL, metodología, alcance, vigencia, incertidumbre y responsable. Si falta respaldo, el indicador debe mostrarse como no disponible.

Los eventos elegibles se aplicarán una sola vez por transacción conforme a metodología documentada. Cancelaciones, reembolsos y correcciones generan reversión o ajuste auditable. Las cifras estimadas se etiquetan como estimaciones; no equivalen automáticamente a producción evitada.

No inventar factores científicos ni atribuir impactos sin evidencia.
