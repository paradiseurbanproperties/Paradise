# Paradise Circular — dirección visual

## Concepto

**Mercado claro y confiable.** Paradise se siente como un marketplace cuidado y fácil de recorrer: blanco, negro y grises neutros dan prioridad a la lectura; un verde profundo aparece solo en acentos y estados activos. La marca combina fotografía documental, jerarquía directa y controles familiares.

## Sistema visual

- **Paleta:** negro y grises (`#17191B`, `#555B60`, `#E9EAEB`, `#F6F6F5`) para texto, superficies y separadores; verde bosque (`#176B40`) para acciones primarias, foco y navegación activa, con fondos verdes suaves reservados a orientación y selección. El tema oscuro usa carbón, grises y un verde claro sobrio (`#69B985`). Error y advertencia mantienen colores semánticos propios.
- **Tipografía:** serif expresiva para titulares de marca y sans del sistema para lectura, filtros y tareas operativas. Cuerpo de 16 px o mayor; números y precios con cifras tabulares.
- **Composición pública:** barra superior sobria; portada editorial en dos columnas con búsqueda dominante y foto de objetos restaurados; categorías como navegación; secciones cortas y densas en información útil.
- **Encabezado:** a la derecha, el orden es luna/sol, “Publicar artículo” e icono de perfil. El icono muestra la foto de la persona y abre “Mi cuenta”.
- **Foto de perfil:** imagen circular de 40–80 px, recorte centrado y fallback con inicial; se reutiliza en perfiles públicos y junto al vendedor de cada artículo.
- **Catálogo:** filtros claramente visibles en escritorio y accesibles en móvil; tarjetas con fotografías de artículo cuadradas, título sans de peso medio y precio sans en negrita con cifras tabulares. El avatar de quien publica aparece en círculo junto a su nombre; nada de insignias ornamentales.
- **Cuenta y administración:** marca compartida, navegación distinta por tarea; la ruta actual queda resaltada en verde y `aria-current="page"`. Los títulos de sección de cada panel usan DM Sans en estilo normal y negrita clara, centrados y con una línea fina inferior y contraste monocromático: texto negro sobre blanco en tema claro, blanco sobre negro en tema oscuro. Instrument Serif se reserva para la portada y los encabezados editoriales públicos. Los accesos del resumen de cuenta usan filas clicables con una flecha en un círculo suave, sin subrayados. La navegación emplea iconos SVG de trazo uniforme y una entrada escalonada breve; `prefers-reduced-motion` elimina la animación. Los enlaces mantienen su color y estado hover como indicación, sin subrayado.
- **Iconografía:** usar SVG de trazo uniforme y etiquetas accesibles; no usar emojis ni caracteres decorativos como sustitutos de iconos. Las valoraciones y favoritos reutilizan la estrella SVG.
- **Marca:** el icono de `paradise-icon-v4.svg` es el único símbolo de marca. `SiteBrand` lo muestra en encabezado, pie, login y paneles; la misma fuente genera el favicon SVG, los iconos PNG del manifest y el icono de Apple.
- **Forma y movimiento:** bordes finos, radios discretos, sin sombras decorativas ni glassmorphism. Los cambios de ruta entran con un desplazamiento breve; la portada revela primero su texto y fotografía, y los grupos de artículos aparecen en una secuencia corta. Botones, campos y tarjetas responden a foco, presión y hover. No hay animaciones automáticas en bucle. `prefers-reduced-motion` conserva una confirmación de opacidad y elimina los desplazamientos.
- **Tema oscuro:** superficies carbón y grises con contraste calibrado, no una inversión matemática de la paleta clara.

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
- **Design System:** los roles semánticos se remapearon para los dos temas; la preferencia final del propietario fija la paleta neutra con verde reservado a acentos.
- **Web Design Guidelines:** teclado, foco, contraste AA, controles táctiles, motion reducido y estados de formulario.
- **Vercel React Best Practices:** conservar Server Components para páginas de lectura y evitar JavaScript de cliente sin necesidad.
- **Playwright:** capturas iniciales y de comparación por viewport/tema; probar rutas modificadas con navegación real.

## Activo gráfico

`public/images/brand/paradise-circular-workshop.webp` es una escena conceptual generada para la marca (silla reparada, libros, textil y cerámica). No representa un listing ni una transacción. La versión de origen se convirtió a WebP de 1440 × 960 y 189 KB para usarla en la portada sin una descarga excesiva.

DM Sans e Instrument Serif se sirven localmente desde `public/fonts/`; se descargaron en formato WOFF2 y sus licencias OFL están en esa carpeta.
