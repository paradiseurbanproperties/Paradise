import Link from "next/link";

export const metadata = { title: "Términos de uso", alternates: { canonical: "/terminos" } };

export default function TermsPage() {
  return (
    <main className="container legal-page" id="contenido">
      <p className="eyebrow">Documento de demostración · versión draft-2026-11-28</p>
      <h1>Términos de uso.</h1>
      <p className="legal-draft">Borrador académico pendiente de revisión profesional. No habilita operaciones comerciales ni sustituye asesoría legal.</p>
      <h2>Uso de Paradise</h2>
      <p>Paradise se está construyendo como un marketplace para reutilizar, restaurar y recuperar artículos. En esta etapa se pueden preparar borradores y enviar publicaciones elegibles a moderación. La compra, venta, mensajería y cobro todavía no están disponibles; no se reciben pagos reales.</p>
      <h2>Cuenta y seguridad</h2>
      <p>Debes proporcionar información de cuenta correcta, proteger tu contraseña y usar una cuenta propia. La verificación demostrativa local solo acepta un fixture claramente ficticio. No envíes identificaciones reales durante esta etapa.</p>
      <h2>Contenido y artículos</h2>
      <p>Las publicaciones deben cumplir la <Link href="/politica-de-publicaciones">Política de publicaciones</Link> y pasan por moderación. No publiques datos personales, documentos oficiales ni contenido que no tengas derecho a compartir. Las reservas y transacciones aún no están disponibles.</p>
      <h2>Pagos</h2>
      <p>Paradise no procesa pagos reales en esta versión. Cualquier flujo académico futuro se identificará claramente como simulado.</p>
      <h2>Cambios y contacto</h2>
      <p>Esta versión se conserva con la aceptación de la cuenta para poder auditar qué documento se presentó. Antes de una operación comercial, deberá reemplazarse por términos revisados y completos.</p>
    </main>
  );
}
