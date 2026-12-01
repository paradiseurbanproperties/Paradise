import { redirect } from "next/navigation";
import { createDonationRequestAction, registerOrganizationAction, transitionDonationOfferAction } from "@/features/donations/actions";
import { donationMaterialLabels, getDonationWorkspace, organizationTypeLabels } from "@/features/donations/repository";

export const metadata = { title: "Donaciones", robots: { index: false, follow: false } };

const statusLabels: Record<string, string> = {
  pending: "En revisión",
  approved: "Aprobada",
  rejected: "Necesita cambios",
  open: "Abierta",
  fulfilled: "Cubierta",
  closed: "Cerrada",
  offered: "Oferta enviada",
  accepted: "Aceptada · coordina la entrega",
  delivered: "Entrega declarada · falta confirmar recepción",
  completed: "Entrega confirmada",
  withdrawn: "Retirada",
};

export default async function AccountDonationsPage({ searchParams }: { searchParams: Promise<{ estado?: string | string[] }> }) {
  const [workspace, params] = await Promise.all([getDonationWorkspace(), searchParams]);
  if (!workspace) redirect("/iniciar-sesion?next=/cuenta/donaciones");
  const status = Array.isArray(params.estado) ? params.estado[0] : params.estado;

  return (
    <section className="account-card donation-workspace" aria-labelledby="account-donations-title">
      <p className="eyebrow">Comunidad Paradise</p>
      <h1 id="account-donations-title">Donaciones</h1>
      <p>Administra solicitudes institucionales y el seguimiento de los recursos que ofreciste.</p>
      {status === "oferta-enviada" ? <p className="form-feedback form-feedback--success" role="status">Oferta enviada. Te avisaremos cuando la institución responda.</p> : null}
      {status === "actualizado" ? <p className="form-feedback form-feedback--success" role="status">El estado se actualizó.</p> : null}
      {status && ["registro-error", "solicitud-error", "accion-no-disponible", "solicitud-invalida", "datos-invalidos"].includes(status) ? <p className="field-error" role="alert">No se pudo guardar. Revisa la información y vuelve a intentarlo.</p> : null}

      {!workspace.organization ? (
        <section className="donation-management-section" aria-labelledby="institution-register-title">
          <h2 id="institution-register-title">Registrar una institución</h2>
          <p>Escuelas, organizaciones, instituciones públicas y comunidades pueden solicitar aprobación para publicar necesidades.</p>
          <form action={registerOrganizationAction} className="auth-form">
            <label className="form-field" htmlFor="organization-name"><span>Nombre público de la institución</span><input id="organization-name" maxLength={120} minLength={2} name="name" required /></label>
            <label className="form-field" htmlFor="organization-type"><span>Tipo de institución</span><select id="organization-type" name="organizationType" required><option value="school">Escuela</option><option value="nonprofit">Organización sin fines de lucro</option><option value="public_institution">Institución pública</option><option value="community">Comunidad</option></select></label>
            <label className="form-field" htmlFor="organization-website"><span>Sitio web <span className="field-hint">(opcional)</span></span><input id="organization-website" maxLength={300} name="website" type="url" /></label>
            <div className="listing-form-grid">
              <label className="form-field" htmlFor="organization-municipality"><span>Municipio</span><input id="organization-municipality" maxLength={120} minLength={2} name="municipality" required /></label>
              <label className="form-field" htmlFor="organization-state"><span>Estado</span><input id="organization-state" maxLength={120} minLength={2} name="state" required /></label>
            </div>
            <p className="field-hint">La información será visible públicamente si se aprueba el perfil. No incluyas datos personales de estudiantes o beneficiarios.</p>
            <button className="button button--primary" type="submit">Enviar a revisión</button>
          </form>
        </section>
      ) : (
        <>
          <section className="donation-organization-summary" aria-label="Perfil institucional">
            <div><span className="status-label">Institución</span><strong>{workspace.organization.name}</strong></div>
            <div><span className="status-label">Tipo</span><strong>{organizationTypeLabels[workspace.organization.organization_type] ?? "Institución"}</strong></div>
            <div><span className="status-label">Estado</span><strong>{statusLabels[workspace.organization.verification_status] ?? workspace.organization.verification_status}</strong></div>
          </section>
          {workspace.organization.verification_status === "pending" ? <p className="field-hint">Un administrador revisará el perfil. Cuando se apruebe, podrás publicar solicitudes.</p> : null}
          {workspace.organization.verification_status === "rejected" ? <p className="field-hint">El perfil requiere cambios. Contacta a soporte para actualizar el registro.</p> : null}
          {workspace.organization.verification_status === "approved" ? (
            <section className="donation-management-section" aria-labelledby="new-request-title">
              <h2 id="new-request-title">Publicar una necesidad</h2>
              <form action={createDonationRequestAction} className="auth-form">
                <label className="form-field" htmlFor="request-title"><span>¿Qué necesitan?</span><input id="request-title" maxLength={120} minLength={5} name="title" required /></label>
                <label className="form-field" htmlFor="request-description"><span>Descripción y condiciones de entrega</span><textarea id="request-description" maxLength={2000} minLength={20} name="description" required rows={4} /></label>
                <div className="listing-form-grid">
                  <label className="form-field" htmlFor="request-material"><span>Tipo de recurso</span><select id="request-material" name="materialType">{Object.entries(donationMaterialLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
                  <label className="form-field" htmlFor="request-quantity"><span>Cantidad requerida</span><input id="request-quantity" min="0.001" name="quantity" required step="any" type="number" /></label>
                </div>
                <label className="form-field" htmlFor="request-unit"><span>Unidad</span><select id="request-unit" name="unit"><option value="pieza">Pieza</option><option value="kg">Kilogramo</option><option value="g">Gramo</option><option value="litro">Litro</option><option value="paquete">Paquete</option><option value="otro">Otra</option></select></label>
                <button className="button button--primary" type="submit">Publicar solicitud</button>
              </form>
            </section>
          ) : null}
          {workspace.requests.length ? <section className="donation-management-section" aria-labelledby="my-requests-title">
            <h2 id="my-requests-title">Solicitudes publicadas</h2>
            <ul className="donation-management-list">{workspace.requests.map((request) => <li key={request.id}><div><strong>{request.title}</strong><span>{donationMaterialLabels[request.material_type]} · {request.quantity} {request.unit} · {statusLabels[request.status] ?? request.status}</span></div></li>)}</ul>
          </section> : null}
          {workspace.receivedOffers.length ? <section className="donation-management-section" aria-labelledby="received-offers-title">
            <h2 id="received-offers-title">Ofertas recibidas</h2>
            <ul className="donation-management-list">{workspace.receivedOffers.map((offer) => {
              const request = workspace.requests.find((item) => item.id === offer.request_id);
              return <li key={offer.id}>
              <div><strong>{workspace.requestTitles.get(offer.request_id) ?? "Solicitud"}</strong><span>{offer.offered_quantity} {request?.unit ?? "unidades"} · {statusLabels[offer.status] ?? offer.status}{offer.note ? ` · ${offer.note}` : ""}</span></div>
              <div className="donation-inline-actions">
                {offer.status === "offered" ? <>
                  <form action={transitionDonationOfferAction}><input name="offerId" type="hidden" value={offer.id} /><input name="action" type="hidden" value="accept" /><button className="button button--primary button--small" type="submit">Aceptar</button></form>
                  <form action={transitionDonationOfferAction}><input name="offerId" type="hidden" value={offer.id} /><input name="action" type="hidden" value="reject" /><button className="button button--secondary button--small" type="submit">Rechazar</button></form>
                </> : null}
                {offer.status === "delivered" ? <form action={transitionDonationOfferAction} className="donation-confirm-form"><input name="offerId" type="hidden" value={offer.id} /><input name="action" type="hidden" value="confirm_received" />{request?.material_type === "organic_waste" ? <label className="form-field" htmlFor={`utilized-${offer.id}`}><span>Cantidad aprovechada ({request.unit})</span><input id={`utilized-${offer.id}`} max={offer.offered_quantity} min="0" name="quantityUtilized" required step="0.001" type="number" /></label> : null}<button className="button button--primary button--small" type="submit">Confirmar recepción</button></form> : null}
              </div>
            </li>})}</ul>
          </section> : null}
        </>
      )}

      {workspace.sentOffers.length ? <section className="donation-management-section" aria-labelledby="sent-offers-title">
        <h2 id="sent-offers-title">Donaciones ofrecidas</h2>
        <ul className="donation-management-list">{workspace.sentOffers.map((offer) => <li key={offer.id}>
          <div><strong>Oferta {offer.id.slice(0, 8)}</strong><span>{offer.offered_quantity} unidades · {statusLabels[offer.status] ?? offer.status}{offer.note ? ` · ${offer.note}` : ""}</span></div>
          <div className="donation-inline-actions">
            {offer.status === "offered" ? <form action={transitionDonationOfferAction}><input name="offerId" type="hidden" value={offer.id} /><input name="action" type="hidden" value="withdraw" /><button className="button button--secondary button--small" type="submit">Retirar oferta</button></form> : null}
            {offer.status === "accepted" ? <form action={transitionDonationOfferAction}><input name="offerId" type="hidden" value={offer.id} /><input name="action" type="hidden" value="mark_delivered" /><button className="button button--primary button--small" type="submit">Marcar como entregada</button></form> : null}
          </div>
        </li>)}</ul>
      </section> : null}
    </section>
  );
}
