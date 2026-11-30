# Impacto ambiental

## Estado

El backend ofrece `get_circular_impact_summary()` con conteos reales de transacciones internas completadas, artículos clasificados como reutilizados o restaurados y agrupaciones por categoría y mes UTC. La consulta usa el snapshot de la venta y el evento de finalización, por lo que cada transacción cuenta una vez; cierres externos, cancelaciones y reembolsos quedan fuera. En Production los conteos verificados son cero. `/impacto` muestra estos datos, o un estado no disponible si falla la consulta.

`get_my_circular_impact_summary()` agrega compras y ventas completadas de la sesión actual sin permitir consultar otra cuenta; `/cuenta/impacto` presenta esos conteos como participación personal. La suma de participaciones de compradores y vendedores no equivale al total colectivo, pues ambos participan en una misma transacción.

`/admin/sostenibilidad` permite capturar y revisar factores versionados con fuente, metodología, alcance e incertidumbre, pero el catálogo remoto inicia vacío. No se han aprobado factores: CO₂, agua, residuos y materiales recuperados siguen no disponibles. No se han creado eventos ambientales estimados.

## Metodología requerida

Cada factor futuro debe registrar categoría, indicador, unidad, valor, fuente y URL, metodología, alcance, vigencia, incertidumbre y responsable. Si falta respaldo, el indicador debe mostrarse como no disponible.

Los eventos elegibles se aplicarán una sola vez por transacción conforme a metodología documentada. Cancelaciones, reembolsos y correcciones generan reversión o ajuste auditable. Las cifras estimadas se etiquetan como estimaciones; no equivalen automáticamente a producción evitada.

No inventar factores científicos ni atribuir impactos sin evidencia.

## Criterio para estimar beneficios por reutilización

Una transacción completada demuestra que hubo una segunda venta dentro de Paradise; por sí sola no demuestra que se haya evitado fabricar un artículo nuevo ni permite estimar emisiones, agua o residuos evitados. Una estimación de ciclo de vida necesita definir, al menos, el producto y su funcionalidad, la alternativa de fin de vida, fabricación de referencia, duración y frecuencia de uso, cuánto desplazó realmente a una compra nueva y los posibles efectos rebote. La metodología de EPA WARM v16 modela estos escenarios por material y compara gestión de residuos y reducción en la fuente; sus factores y supuestos corresponden a su modelo estadounidense y no se importan automáticamente a México. Un estudio revisado por pares sobre reutilización de chaquetas encontró que la conclusión cambia según uso observado, desplazamiento imperfecto y rebote; por eso una etiqueta “circular” no basta para atribuir un beneficio.

Para habilitar factores cuantitativos en Paradise se requiere una fuente y un modelo cuyo alcance geográfico, material/categoría, unidad funcional, periodo y escenarios sean compatibles con la transacción y el contexto de México. La aprobación administrativa del registro no sustituye esa evaluación metodológica. En ausencia de estos datos, CO₂ equivalente, agua ahorrada, residuos evitados y materiales recuperados permanecen no disponibles. No se crea un evento ambiental estimado con un factor genérico. La cantidad de artículos y el peso declarado por quien publica siguen siendo métricas de actividad/declaración, no beneficios ambientales medidos.

Referencias revisadas el 2026-11-30:

- U.S. EPA, [WARM v16: Documentation for Management Practices](https://www.epa.gov/system/files/documents/2024-01/warm_management_practices_v16_dec.pdf), diciembre de 2023. Presenta factores por material y comparación entre reducción en la fuente y opciones de manejo; sirve como referencia metodológica, no como factor automáticamente aplicable a México.
- André, H. (2024), [Opening the black box of the use phase in circular economy life cycle assessments: Environmental performance of shell jacket reuse](https://link.springer.com/article/10.1111/jiec.13475), *Journal of Industrial Ecology*. Caso de chaquetas reutilizadas en Suecia; sus resultados no se extrapolan como coeficiente para Paradise y muestran por qué hay que modelar uso y sustitución.

## Peso declarado de artículos circulados (2026-11-30)

Las ventas internas completadas suman el `weight_grams` opcional del snapshot comercial. El total público cuenta cada transacción una vez; los paneles privados muestran la participación de comprador y vendedor en ese mismo peso y no deben sumarse entre sí. La respuesta distingue el número de artículos con peso y devuelve `null` si no hay pesos declarados. Es un dato aproximado reportado por el vendedor; no mide residuos evitados, agua ni emisiones. Los cierres externos y transacciones sin completar se excluyen. Migración local `20261130080002`, remota `20261130080112`.
