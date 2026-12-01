import type { Metadata } from "next";
import Link from "next/link";
import { getCurrentPublicIdentity } from "@/features/auth/dal";
import { createDonationOfferAction } from "@/features/donations/actions";
import { donationMaterialLabels, getPublicDonationRequests, organizationTypeLabels } from "@/features/donations/repository";

export const metadata: Metadata = {
  title: "Donaciones",
  description: "Conecta recursos disponibles con escuelas, instituciones y comunidades que los solicitan.",
  alternates: { canonical: "/donaciones" },
};

export default async function DonationsPage({ searchParams }: { searchParams: Promise<{ estado?: string | string[] }> }) {
  const [requests, identity, params] = await Promise.all([
    getPublicDonationRequests().catch(() => []),
    getCurrentPublicIdentity().catch(() => null),
    searchParams,
  ]);
  const status = Array.isArray(params.estado) ? params.estado[0] : params.estado;

  return (
    <main className="site-main donation-page container" id="contenido">
      <header className="catalog-heading">
        <p className="eyebrow">Apoyo comunitario</p>
        <h1>Donaciones que encuentran destino.</h1>
        <p>Las instituciones aprobadas publican lo que necesitan. Personas y empresas pueden ofrecer productos o materiales y confirmar la entrega desde su cuenta.</p>
        <Link className="button button--secondary" href={identity ? "/cuenta/donaciones" : "/iniciar-sesion?next=/cuenta/donaciones"}>
          {identity ? "Administrar donaciones" : "Iniciar sesión para participar"}
        </Link>
        {identity ? <p className="field-hint">Para enviar una oferta necesitas correo confirmado, identidad aprobada y cuenta activa.</p> : null}
      </header>
      {status === "oferta-no-disponible" ? <p className="form-feedback" role="alert">No se pudo enviar. Verifica tu cuenta o vuelve a cargar la solicitud.</p> : null}
      {status === "oferta-enviada" ? <p className="form-feedback form-feedback--success" role="status">Tu oferta fue enviada. Puedes seguirla desde Mi cuenta → Donaciones.</p> : null}
      <section aria-labelledby="donation-requests-title" className="donation-list">
        <div className="home-listings__heading">
          <div><p className="eyebrow">Solicitudes activas</p><h2 id="donation-requests-title">¿Qué necesitan?</h2></div>
        </div>
        {requests.length ? <div className="donation-grid">
          {requests.map((request) => (
            <article className="donation-card" key={request.id}>
              <p className="eyebrow">{donationMaterialLabels[request.material_type] ?? "Donación"}</p>
              <h3>{request.title}</h3>
              <p>{request.description}</p>
              <p className="donation-card__quantity">Solicita {new Intl.NumberFormat("es-MX", { maximumFractionDigits: 3 }).format(request.quantity)} {request.unit}</p>
              <div className="donation-card__organization">
                <strong>{request.organization.name}</strong>
                <span>{organizationTypeLabels[request.organization.organization_type] ?? "Institución"} · {request.organization.municipality}, {request.organization.state}</span>
              </div>
              {identity ? <form action={createDonationOfferAction} className="donation-offer-form">
                <input name="requestId" type="hidden" value={request.id} />
                <label className="form-field" htmlFor={`donation-quantity-${request.id}`}>
                  <span>¿Cuánto puedes donar? ({request.unit})</span>
                  <input id={`donation-quantity-${request.id}`} max="1000000000" min="0.001" name="quantity" required step="any" type="number" />
                </label>
                <label className="form-field" htmlFor={`donation-note-${request.id}`}>
                  <span>Nota para la institución <span className="field-hint">(opcional)</span></span>
                  <textarea id={`donation-note-${request.id}`} maxLength={1000} name="note" rows={2} />
                </label>
                <button className="button button--primary" type="submit">Ofrecer donación</button>
              </form> : <p className="field-hint">Inicia sesión para ofrecer una donación.</p>}
            </article>
          ))}
        </div> : <p className="impact-empty">Por ahora no hay solicitudes abiertas de instituciones aprobadas.</p>}
      </section>
      <p className="donation-page__note">Paradise registra ofrecimientos y confirmaciones de entrega. Para residuos orgánicos, la institución reporta la cantidad que aprovechó. No procesa dinero ni verifica por cuenta propia el valor o el peso de los recursos entregados.</p>
    </main>
  );
}
