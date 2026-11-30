export const metadata = { title: "Aviso de privacidad", alternates: { canonical: "/privacidad" } };

export default function PrivacyPage() {
  return (
    <main className="container legal-page" id="contenido">
      <p className="eyebrow">Documento de demostración · versión draft-2026-11-28</p>
      <h1>Aviso de privacidad.</h1>
      <p className="legal-draft">Borrador académico pendiente de revisión profesional. No recolectes identificaciones auténticas ni uses esta versión para operar comercialmente.</p>
      <h2>Datos tratados en esta fase</h2>
      <p>Para crear una cuenta se usa un correo para autenticación y confirmación, además de nombre visible, nombre de usuario y las aceptaciones de este aviso y los términos. El perfil puede incluir una biografía y municipio o zona aproximada que serán públicos.</p>
      <h2>Propósitos</h2>
      <p>Los datos de cuenta se usan para acceso, seguridad y presentación del perfil. Quienes publican también almacenan descripción, categoría, precio, zona aproximada e imágenes del artículo. Las conversaciones, ofertas y operaciones académicas guardan su historial; los pagos son exclusivamente simulados.</p>
      <h2>Reportes de publicaciones</h2>
      <p>Al denunciar una publicación se conservan el motivo, detalles y una copia del título para que puedas consultar el caso. Solo tú y el equipo autorizado de moderación con MFA pueden leer el reporte. El vendedor no ve tu identidad ni los detalles. El plazo de conservación y el procedimiento final para solicitudes de eliminación están pendientes de revisión legal antes de cualquier operación comercial.</p>
      <h2>Documentos de identidad y pagos</h2>
      <p>La carga de identificaciones y el procesamiento de pagos reales no están habilitados. No envíes una INE, datos bancarios ni números de tarjeta durante el desarrollo.</p>
      <h2>Seguridad y solicitudes</h2>
      <p>Se aplican controles de acceso en la aplicación y la base de datos. Desde Seguridad de la cuenta puedes descargar una copia JSON de los datos principales y registrar o cancelar una solicitud de eliminación. La descarga no incluye archivos binarios; la solicitud no borra la cuenta automáticamente. El procedimiento final de eliminación y conservación requiere revisión antes de operar comercialmente.</p>
      <h2>Conservación y cambios</h2>
      <p>La aceptación de este borrador se registra con su versión y fecha para pruebas. El plazo de conservación y las finalidades definitivas están pendientes de revisión legal; se actualizarán antes de recopilar datos sensibles.</p>
    </main>
  );
}
