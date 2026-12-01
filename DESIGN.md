# Paradise Circular — dirección visual

## Concepto

**Mercado claro y confiable.** Paradise se siente como un marketplace cuidado y fácil de recorrer: azul marino, blanco y grises neutros dan prioridad a la lectura y a las acciones. La marca combina fotografía documental, jerarquía directa y controles familiares.

## Sistema visual

- **Paleta:** azul marino (`#183A56`) para acciones principales; blanco (`#FFFFFF`) y grises fríos (`#F5F7F9`, `#E8EDF1`, `#C9D1D9`) para superficies y separadores; gris carbón (`#202B35`) para lectura. En tema oscuro se usan azul pálido, carbón y grises; no se invierten los valores mecánicamente. Error, éxito y advertencia conservan roles semánticos propios.
- **Tipografía:** serif expresiva para titulares de marca y sans del sistema para lectura, filtros y tareas operativas. Cuerpo de 16 px o mayor; números y precios con cifras tabulares.
- **Composición pública:** barra superior sobria; portada editorial en dos columnas con búsqueda dominante y foto de objetos restaurados; categorías como navegación; secciones cortas y densas en información útil.
- **Catálogo:** filtros claramente visibles en escritorio y accesibles en móvil; tarjetas de imagen y metadatos con precio y condición legibles; nada de insignias ornamentales.
- **Cuenta y administración:** marca compartida, navegación distinta por tarea; la ruta actual queda resaltada con fondo berenjena/lavanda y `aria-current="page"`. Tablas y estados conservan prioridad a lectura, densidad controlada y jerarquía funcional.
- **Forma y movimiento:** bordes finos, radios discretos, sin sombras decorativas ni glassmorphism; navegación y contenido de panel usan un cambio de selección y un barrido de entrada breves; `prefers-reduced-motion` elimina el barrido y acorta transiciones.
- **Tema oscuro:** superficies carbón y azul grisáceo con contraste calibrado, no una inversión matemática de la paleta clara.

## Reglas de contenido visual

- Las fotos de la marca ilustran reutilización y reparación; nunca se presentan como una publicación real.
- Solo el catálogo real puede mostrar productos en venta. Sin resultados, mantener un estado vacío honesto.
- Evitar iconos emoji, badges de relleno, carruseles automáticos y textos genéricos de sostenibilidad.
- Cada control conserva etiqueta, foco visible, feedback de carga y errores cerca del campo.

## Skills aplicadas

- **UI/UX Pro Max:** búsqueda de sistema para marketplace circular. El patrón de búsqueda y descubrimiento fue pertinente; la paleta azul sugerida fue descartada por no coincidir con Paradise. No se persistió el resultado fuera de esta decisión documentada.
- **Taste Skill:** una sola dirección visual, contenido en voz concreta y foto editorial realista en lugar de bloques decorativos repetidos.
- **Frontend Design:** implementar la composición con componentes y CSS del proyecto, manteniendo la app modular.
- **Impeccable:** auditar jerarquía, densidad, contraste, copys y ausencia de patrones genéricos después de cada vista.
- **Design System:** remapear roles semánticos para los dos temas y los estados de navegación; se eligió violeta/lavanda/azafrán por contraste y carácter editorial, sin depender de verde como señal de circularidad.
- **Web Design Guidelines:** teclado, foco, contraste AA, controles táctiles, motion reducido y estados de formulario.
- **Vercel React Best Practices:** conservar Server Components para páginas de lectura y evitar JavaScript de cliente sin necesidad.
- **Playwright:** capturas iniciales y de comparación por viewport/tema; probar rutas modificadas con navegación real.

## Activo gráfico

`public/images/brand/paradise-circular-workshop.webp` es una escena conceptual generada para la marca (silla reparada, libros, textil y cerámica). No representa un listing ni una transacción. La versión de origen se convirtió a WebP de 1440 × 960 y 189 KB para usarla en la portada sin una descarga excesiva.

DM Sans e Instrument Serif se sirven localmente desde `public/fonts/`; se descargaron en formato WOFF2 y sus licencias OFL están en esa carpeta.
