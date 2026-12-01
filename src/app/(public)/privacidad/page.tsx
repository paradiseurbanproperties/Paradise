export const metadata = { title: "Aviso de privacidad", alternates: { canonical: "/privacidad" } };

export default function PrivacyPage() {
  return (
    <main className="container legal-page" id="contenido">
      <p className="eyebrow">Aviso en revisión · versión identity-review-v1</p>
      <h1>Aviso de privacidad.</h1>
      <p className="legal-draft">Borrador académico pendiente de revisión profesional. Describe el tratamiento técnico habilitado en Paradise; no acredita cumplimiento legal ni sustituye asesoría especializada.</p>
      <h2>Datos tratados en esta fase</h2>
      <p>Para crear una cuenta se usa un correo para autenticación y confirmación, además de nombre visible, nombre de usuario y las aceptaciones de este aviso y los términos. El perfil puede incluir una biografía y municipio o zona aproximada que serán públicos.</p>
      <h2>Propósitos</h2>
      <p>Los datos de cuenta se usan para acceso, seguridad y presentación del perfil. Quienes publican también almacenan descripción, categoría, precio, zona aproximada e imágenes del artículo. Las conversaciones, ofertas y operaciones guardan su historial. Paradise no procesa cargos ni recibe o transfiere dinero.</p>
      <h2>Mapas</h2>
      <p>El selector de ubicación usa OpenFreeMap. Al abrir una ficha, el navegador solicita teselas de calles a OpenStreetMap para mostrar el área aproximada; el proveedor recibe esas solicitudes y metadatos técnicos de conexión. La ubicación publicada se redondea y no muestra una dirección exacta.</p>
      <h2>Reportes de publicaciones</h2>
      <p>Al denunciar una publicación se conservan el motivo, detalles y una copia del título para que puedas consultar el caso. Solo tú y el equipo autorizado de moderación con MFA pueden leer el reporte. El vendedor no ve tu identidad ni los detalles. El plazo de conservación y el procedimiento final para solicitudes de eliminación están pendientes de revisión legal antes de cualquier operación comercial.</p>
      <h2>Verificación de identidad</h2>
      <p>Si solicitas verificar tu identidad, Paradise trata el nombre completo como aparece en tu documento, la fecha de nacimiento, tu domicilio completo y una imagen del documento que adjuntes. Se usan exclusivamente para comparar los datos y decidir la solicitud. El personal autorizado de verificación puede consultarlos con autenticación multifactor; cada lectura de los datos y de la imagen queda registrada sin copiar el contenido a la bitácora. La imagen se reescribe como JPEG para quitar metadatos incrustados; no se hace OCR ni reconocimiento facial.</p>
      <p>El documento y los datos capturados se conservan mientras la solicitud está pendiente, por un máximo técnico de siete días. Al guardar una decisión final, se programa su eliminación al cumplirse 24 horas; la limpieza automática corre cada hora y vuelve a intentar si Storage no confirma el borrado. El estado de la decisión y una auditoría minimizada se conservan hasta 90 días. Antes de enviar, la persona debe otorgar autorización electrónica expresa a esta finalidad.</p>
      <h2>Pagos</h2>
      <p>Las operaciones pueden mostrar importes y estados de pago, pero Paradise no solicita datos bancarios, no procesa cargos ni recibe o transfiere dinero.</p>
      <h2>Seguridad y solicitudes</h2>
      <p>Se aplican controles de acceso en la aplicación y la base de datos. Desde Seguridad de la cuenta puedes descargar una copia JSON de los datos principales y registrar o cancelar una solicitud de eliminación. La descarga no incluye archivos binarios; la solicitud no borra la cuenta automáticamente. El procedimiento final de eliminación y conservación requiere revisión antes de operar comercialmente.</p>
      <h2>Conservación y cambios</h2>
      <p>La versión del aviso y la fecha de autorización se guardan junto a la solicitud. Esta versión, sus finalidades, plazos y mecanismos para ejercer derechos deben revisarse profesionalmente antes de operar comercialmente; la implementación técnica no constituye una validación legal.</p>
    </main>
  );
}
