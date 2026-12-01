import { reviewOrganizationAction } from "@/features/donations/actions";
import { getPendingOrganizations } from "@/features/donations/repository";
import { organizationTypeLabels } from "@/features/donations/repository";

export const metadata = { title: "Revisión institucional", robots: { index: false, follow: false } };

export default async function AdminOrganizationsPage() {
  const organizations = await getPendingOrganizations();
  return (
    <section className="admin-card" aria-labelledby="admin-organizations-title">
      <p className="eyebrow">Moderación</p>
      <h1 id="admin-organizations-title">Revisión de instituciones</h1>
      <p>Aprueba perfiles institucionales para que puedan publicar solicitudes de donación. Los datos públicos son nombre, tipo y localidad.</p>
      {organizations.length ? <div className="admin-review-list">{organizations.map((organization) => (
        <article className="admin-review-card" key={organization.id}>
          <div>
            <p className="eyebrow">{organizationTypeLabels[organization.organization_type] ?? "Institución"}</p>
            <h2>{organization.name}</h2>
            <p>{organization.municipality}, {organization.state}</p>
            {organization.website ? <p><a href={organization.website} rel="noreferrer" target="_blank">Consultar sitio institucional</a></p> : null}
            <p className="field-hint">Solicitud recibida: {new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeZone: "America/Mexico_City" }).format(new Date(organization.created_at))}</p>
          </div>
          <div className="donation-inline-actions">
            <form action={reviewOrganizationAction}><input name="organizationId" type="hidden" value={organization.id} /><input name="decision" type="hidden" value="approved" /><button className="button button--primary" type="submit">Aprobar</button></form>
            <form action={reviewOrganizationAction}><input name="organizationId" type="hidden" value={organization.id} /><input name="decision" type="hidden" value="rejected" /><button className="button button--secondary" type="submit">Rechazar</button></form>
          </div>
        </article>
      ))}</div> : <p className="impact-empty">No hay instituciones pendientes de revisión.</p>}
    </section>
  );
}
