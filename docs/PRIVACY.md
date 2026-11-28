# Privacidad

## Estado

El aviso de privacidad y los términos comerciales están pendientes de revisión profesional antes de una operación comercial. No solicitar identificaciones reales durante desarrollo, seeds o pruebas. Existe una policy local de bucket privado que solo permite al propietario cargar y leer sus propios objetos; aún no hay interfaz que recopile identificaciones ni acceso administrativo implementado.

## Principios

- Minimizar datos y separar perfil público de información privada.
- No exponer correo, domicilio exacto, documentos ni información financiera en perfiles públicos.
- `identity-documents` se crea privado en la pila local, admite JPEG/PNG hasta 5 MiB y limita lectura/carga al propietario. No se desplegó ni se cargaron documentos. El acceso administrativo, URLs temporales, auditoría, retención y eliminación deben diseñarse y probarse antes de habilitar recopilación.
- No usar OCR, reconocimiento facial o biometría sin autorización independiente.
- Definir exportación, rectificación, eliminación, anonimización y conservación legal.
- No guardar PII, secretos ni mensajes privados íntegros en auditoría o analítica.

Usar archivos de identidad ficticios claramente marcados como demostración. Una revisión visual no garantiza por sí sola la autenticidad de una identidad.
