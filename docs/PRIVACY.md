# Privacidad

## Estado

Las páginas `/terminos` y `/privacidad` son borradores académicos que indican la revisión profesional pendiente antes de operar comercialmente. Signup exige aceptar las versiones actuales y guarda ambos consentimientos con fecha de base de datos. No solicitar identificaciones reales durante desarrollo, seeds o pruebas. El flujo para documentos y acceso administrativo todavía no existe.

## Principios

- Minimizar datos y separar perfil público de información privada.
- No exponer correo, domicilio exacto, documentos ni información financiera en perfiles públicos.
- El correo vive en Supabase Auth y no se copia al perfil público. `/perfil/[username]` expone solo nombre de usuario, nombre público, biografía, municipio y fecha de creación.
- Consentimientos se guardan en filas separadas y versionadas en la transacción de alta. Los valores actuales identifican los documentos como borradores académicos.
- `identity-documents` se crea privado en la pila local, admite JPEG/PNG hasta 5 MiB y limita lectura/carga al propietario. Un PNG de prueba de 1 píxel confirmó carga, descarga propia, URL firmada propia y bloqueo entre cuentas; se eliminó después del test. No se cargaron documentos reales ni se desplegó Storage remoto. El acceso administrativo auditado, retención y eliminación deben implementarse y probarse antes de habilitar la demo.
- La auditoría de Fase 06 confirmó que las policies actuales no permiten al administrador leer estos objetos; tampoco existe aún un registro de solicitud, revisión o auditoría. Un flujo futuro deberá estar deshabilitado fuera del entorno demo y utilizar solo archivos ficticios hasta que la política legal y de retención se apruebe.
- Propuesta técnica aún no implementada para la demo: eliminar el binario al cerrar la revisión o a las 24 horas como máximo y conservar solo estado/eventos minimizados por 90 días desde cierre, luego borrar o anonimizar. La purga debe probarse antes de habilitar el flujo; estos plazos no reemplazan una política de privacidad revisada profesionalmente.
- No usar OCR, reconocimiento facial o biometría sin autorización independiente.
- Definir exportación, rectificación, eliminación, anonimización y conservación legal.
- No guardar PII, secretos ni mensajes privados íntegros en auditoría o analítica.

Usar archivos de identidad ficticios claramente marcados como demostración. Una revisión visual no garantiza por sí sola la autenticidad de una identidad. La ruta de alta no solicita identificaciones, CURP ni domicilio.
