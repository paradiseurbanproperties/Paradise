export const metadata = { title: "Aviso de privacidad" };

export default function PrivacyPage() {
  return (
    <main className="container legal-page" id="contenido">
      <p className="eyebrow">Documento de demostración · versión draft-2026-11-28</p>
      <h1>Aviso de privacidad.</h1>
      <p className="legal-draft">Borrador académico pendiente de revisión profesional. No recolectes identificaciones auténticas ni uses esta versión para operar comercialmente.</p>
      <h2>Datos tratados en esta fase</h2>
      <p>Para crear una cuenta se usa un correo para autenticación y confirmación, además de nombre visible, nombre de usuario y las aceptaciones de este aviso y los términos. El perfil puede incluir una biografía y municipio o zona aproximada que serán públicos.</p>
      <h2>Propósitos</h2>
      <p>Los datos de cuenta se usan para acceso, seguridad y presentación del perfil. La zona es opcional y no debe contener un domicilio exacto. La plataforma todavía no ofrece operaciones de compraventa.</p>
      <h2>Documentos de identidad y pagos</h2>
      <p>La carga de identificaciones y el procesamiento de pagos reales no están habilitados. No envíes una INE, datos bancarios ni números de tarjeta durante el desarrollo.</p>
      <h2>Seguridad y solicitudes</h2>
      <p>Se aplican controles de acceso en la aplicación y la base de datos. Las solicitudes para consultar, rectificar o eliminar información deberán contar con un procedimiento y contacto oficial antes de cualquier lanzamiento comercial.</p>
      <h2>Conservación y cambios</h2>
      <p>La aceptación de este borrador se registra con su versión y fecha para pruebas. El plazo de conservación y las finalidades definitivas están pendientes de revisión legal; se actualizarán antes de recopilar datos sensibles.</p>
    </main>
  );
}
