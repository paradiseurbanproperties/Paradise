# Decisiones técnicas

## 2026-11-28 — Rebuild circular

1. **Monolito modular:** mantener Next.js App Router y organizar producto por features; no añadir microservicios sin una necesidad demostrada.
2. **Base nueva y aislada:** no reutilizar el Supabase conectado anteriormente, que contiene recursos del producto previo. Preservarlo sin escrituras.
3. **Ramas locales:** conservar el original en backup/paradise-inmobiliaria-2026-11-28 y trabajar en rebuild/paradise-circular.
4. **Idioma y moneda:** interfaz inicial en español de México y MXN; instantes almacenados consistentemente en UTC.
5. **Pagos:** proveedor simulado para la etapa académica; sin tarjetas reales ni custodia.
6. **Impacto:** publicar únicamente indicadores con factores y metodología respaldados; sin datos disponibles no se inventan métricas.
7. **Despliegue:** no usar la rama de producción actual hasta validar y obtener autorización específica.
