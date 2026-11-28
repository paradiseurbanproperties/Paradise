# Despliegue

## Estado verificado el 2026-11-28

El proyecto Vercel existente está conectado al repositorio original y despliega la rama main. La consulta de solo lectura mostró un deployment Ready del sitio anterior. Esta reconstrucción local no ha sido desplegada y no se modificó configuración remota.

No hay herramientas Vercel MCP cargadas en esta sesión. El Vercel CLI sí permitió lectura. El MCP de GitHub no está disponible y la autenticación de gh no es válida; no se hizo push.

## Separación pendiente

- Development debe usar un Supabase aislado.
- Preview debe usar un Supabase separado, sin credenciales de escritura de Production.
- Production no se sustituye hasta validar Fase 18 y recibir autorización expresa.
- Revisar Site URL y Redirect URLs de Auth por ambiente.
- No mostrar valores secretos al inspeccionar variables.

## Publicación

Antes de cualquier publicación se revisarán CI, logs, variables por ambiente, rutas críticas, rollback y destino exacto del proyecto. Cualquier cambio de producción o push requiere autorización específica del propietario.
