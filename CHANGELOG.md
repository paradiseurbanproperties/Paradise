# Changelog

Los cambios del marketplace se registran por fase. El historial de la plataforma anterior se preserva en archive/real-estate/CHANGELOG.md y en la rama de respaldo.

## [Unreleased] — 2026-11-28

### Reconstrucción
- Se creó una rama local independiente y se verificó la recuperación del árbol previo.
- Se documentó un plan de 20 fases y se archivaron documentos, migraciones y recursos visuales fuera de las rutas activas.
- Se retiraron las rutas, módulos, endpoints, metadatos, estilos y recursos visuales anteriores del árbol activo. El proyecto conserva solo infraestructura compartida que se revisará por fase.
- Se añadió el shell de Paradise Circular, identidad inicial, tokens, documentación del producto y pruebas E2E de la portada. Se actualizó el nombre del paquete y se retiró Nodemailer, usado únicamente por el correo anterior.
- Validación Fase 02: lint, typecheck, 3 unitarias, build de dos rutas y 2 E2E pasan; axe no encontró violaciones seleccionadas en portada. Las rutas retiradas responden 404. No hay esquema nuevo ni funciones comerciales disponibles.
- Fase 02 quedó registrada en el commit local `d4df80b`; el bundle recuperable actualizado se verificó con las ramas main, backup y rebuild. No hubo push ni cambios remotos.
