import Link from "next/link";

export const metadata = { title: "Términos de uso", alternates: { canonical: "/terminos" } };

export default function TermsPage() {
  return (
    <main className="container legal-page" id="contenido">
      <p className="eyebrow">Documento de demostración · versión draft-2026-11-28</p>
      <h1>Términos de uso.</h1>
      <p className="legal-draft">Borrador académico pendiente de revisión profesional antes de operar comercialmente. No sustituye asesoría legal.</p>
      <h2>Uso de Paradise</h2>
      <p>Paradise es un marketplace para reutilizar, restaurar y recuperar artículos. La plataforma permite publicar artículos, comunicarse, enviar y responder ofertas, y registrar el estado de transacciones. Las acciones de compra no generan cargos ni transferencias; Paradise no recibe ni transfiere dinero.</p>
      <h2>Cuenta y seguridad</h2>
      <p>Debes proporcionar información de cuenta correcta, proteger tu contraseña y usar una cuenta propia. La verificación demostrativa local solo acepta un fixture claramente ficticio. No envíes identificaciones reales durante esta etapa.</p>
      <h2>Contenido y artículos</h2>
      <p>Las publicaciones deben cumplir la <Link href="/politica-de-publicaciones">Política de publicaciones</Link> y pasan por moderación. No publiques datos personales, documentos oficiales ni contenido que no tengas derecho a compartir. Las reservas y transacciones de esta versión sirven para demostrar el flujo de la plataforma y no acreditan una compraventa ni un pago real.</p>
      <h2>Pagos</h2>
      <p>Paradise no solicita datos bancarios ni procesa cargos o transferencias. Los importes y estados que aparecen en las operaciones son registros internos y no representan fondos recibidos, transferidos o liquidados.</p>
      <h2>Cambios y contacto</h2>
      <p>Esta versión se conserva con la aceptación de la cuenta para poder auditar qué documento se presentó. Antes de una operación comercial, deberá revisarse y completarse, incluida la información de contacto y los procedimientos aplicables.</p>
    </main>
  );
}
