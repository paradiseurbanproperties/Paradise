import Link from "next/link";
import { listingPolicyVersion } from "@/features/listings/policy";

export const metadata = {
  title: "Política de publicaciones",
  description: "Artículos permitidos, restricciones y reglas de moderación de Paradise.",
  alternates: { canonical: "/politica-de-publicaciones" },
};

const prohibitedCategories = [
  "Bienes robados, fraudulentos, ilegales o que vulneren derechos de terceros.",
  "Armas de fuego, municiones, explosivos, pirotecnia y componentes para fabricar o modificar armas.",
  "Drogas, sustancias controladas, medicamentos de prescripción y productos médicos cuya autorización o manejo Paradise no puede verificar.",
  "Falsificaciones, réplicas presentadas como originales, copias no autorizadas y artículos que infrinjan derechos de propiedad intelectual.",
  "Productos retirados o sujetos a alertas vigentes de seguridad, caducos o con riesgos que no puedan comunicarse claramente.",
  "Sustancias tóxicas, inflamables o explosivas, residuos peligrosos y materiales que requieran manejo especializado.",
  "Animales vivos, especies protegidas, fauna silvestre y productos de origen sin procedencia legítima acreditable.",
  "Alcohol, tabaco, vapeadores, nicotina y otros artículos restringidos por edad o distribución.",
  "Identificaciones, documentos, datos personales, credenciales de acceso, cuentas digitales o artículos destinados a suplantación.",
];

export default function ListingPolicyPage() {
  return (
    <main className="container legal-page" id="contenido">
      <p className="eyebrow">Regla operativa · {listingPolicyVersion}</p>
      <h1>Política de publicaciones.</h1>
      <p className="legal-draft">Versión académica pendiente de revisión profesional antes de operar comercialmente. No es asesoría legal ni una verificación de seguridad del producto.</p>
      <p>Paradise busca alargar la vida útil de artículos mediante su reutilización, reparación, restauración y recuperación. Publica solo artículos que tengas derecho a ofrecer, describe su estado real y entrega de forma segura.</p>

      <h2>Artículos que no aceptamos</h2>
      <ul>{prohibitedCategories.map((category) => <li key={category}>{category}</li>)}</ul>
      <p>La lista es una regla de la plataforma y no enumera todas las restricciones legales. Paradise puede rechazar o retirar publicaciones que presenten riesgos o no permitan confirmar su cumplimiento.</p>

      <h2>Cómo publicar</h2>
      <ul>
        <li>Usa fotografías del artículo real y menciona defectos, reparaciones, faltantes y riesgos conocidos.</li>
        <li>No publiques objetos ajenos, falsificaciones, datos personales ni domicilios exactos.</li>
        <li>Los artículos “para piezas” deben identificar lo que funciona y lo que requiere reparación; no pueden ofrecer productos sujetos a alertas de retiro o seguridad.</li>
        <li>Solo ofrece materiales reciclables cuyo acopio y entrega no requieran manejar residuos peligrosos.</li>
      </ul>

      <h2>Revisión y denuncias</h2>
      <p>Las publicaciones se revisan manualmente antes de hacerse visibles. Paradise puede aprobarlas, rechazarlas con un motivo o retirarlas después de confirmar una infracción. La revisión no certifica autenticidad, seguridad ni condición.</p>
      <p>Las personas con sesión pueden denunciar una publicación activa de otra cuenta. El vendedor no ve quién hizo el reporte ni los detalles; moderación con MFA revisa el caso. La apelación y el plazo de conservación están pendientes de definir.</p>
      <p>Consulta también los <Link href="/terminos">términos de uso</Link> y el <Link href="/privacidad">aviso de privacidad</Link>.</p>

      <h2>Referencias oficiales</h2>
      <ul>
        <li><a href="https://www.dof.gob.mx/nota_detalle.php?codigo=5758597&amp;fecha=29/05/2025" rel="noreferrer" target="_blank">Diario Oficial: reforma a la Ley Federal de Armas de Fuego y Explosivos</a></li>
        <li><a href="https://www.alertas.gob.mx/inicio" rel="noreferrer" target="_blank">PROFECO y autoridades: Red de Alerta Rápida</a></li>
        <li><a href="https://www.gob.mx/profeco/articulos/alertas-al-consumidor-35310?idiom=es" rel="noreferrer" target="_blank">PROFECO: alertas al consumidor</a></li>
        <li><a href="https://www.gob.mx/cms/uploads/attachment/file/913763/Aviso_de_Riesgo_venta_de_medicamentos_en_sitios_web_03052024.pdf" rel="noreferrer" target="_blank">COFEPRIS: aviso de riesgo sobre medicamentos y dispositivos médicos en sitios web</a></li>
      </ul>
      <p className="field-hint">Versión vigente para esta etapa: {listingPolicyVersion}. Las fuentes son informativas y no sustituyen una revisión jurídica.</p>
    </main>
  );
}
