import Link from "next/link";
import { redirect } from "next/navigation";
import { CreateListingForm } from "@/features/listings/create-listing-form";
import { duplicateListingAction } from "@/features/listings/actions";
import { canCurrentUserPublishListings, getActiveCategories, getSellerListings } from "@/features/listings/repository";
import { getCurrentIdentity } from "@/features/auth/dal";
import { ExternalCloseForm } from "@/features/offers/external-close-form";

export const metadata = { title: "Mis publicaciones" };

const statusLabels: Record<string, string> = {
  draft: "Borrador",
  pending_review: "En revisión",
  active: "Activa",
  reserved: "Reservada",
  sold: "Vendida",
  paused: "Pausada",
  rejected: "Requiere cambios",
  archived: "Archivada",
};

function formatMxn(minorUnits: number) {
  return new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(minorUnits / 100);
}

export default async function ListingsAccountPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [identity, query] = await Promise.all([getCurrentIdentity(), searchParams]);
  if (!identity) redirect("/iniciar-sesion?next=/cuenta/publicaciones");

  const [categories, listings, canPublish] = await Promise.all([
    getActiveCategories(),
    getSellerListings(identity.userId),
    canCurrentUserPublishListings(),
  ]);
  const externalStatus = Array.isArray(query.externa) ? query.externa[0] : query.externa;

  return (
    <section aria-labelledby="listings-title" className="account-card listing-manager" id="contenido">
      <Link className="quiet-link" href="/cuenta">← Volver a mi cuenta</Link>
      <p className="eyebrow">Tu actividad circular</p>
      <h1 id="listings-title">Mis publicaciones.</h1>
      <p className="auth-card__intro">Crea borradores y administra tus artículos. Enviar una publicación a revisión exige correo confirmado, identidad aprobada y cuenta activa.</p>
      {externalStatus === "registrada" ? <p className="form-feedback form-feedback--success" role="status">Registramos el cierre externo. No se contabiliza como pago, comisión o ingreso de Paradise.</p> : null}
      {externalStatus && externalStatus !== "registrada" ? <p className="field-error" role="alert">No se pudo registrar la venta externa. Confirma que el artículo siga activo y que el importe sea válido.</p> : null}

      <section aria-labelledby="new-listing-title" className="listing-manager__section">
        <h2 id="new-listing-title">Crear un borrador</h2>
        <p className="field-hint">Guarda un borrador y agrega fotos. Las imágenes se validan y transforman en el servidor; la publicación requiere verificación de identidad aprobada.</p>
        <CreateListingForm categories={categories} />
      </section>

      <section aria-labelledby="seller-listings-title" className="listing-manager__section">
        <h2 id="seller-listings-title">Tus artículos</h2>
        {listings.length ? (
          <ul className="seller-listings">
            {listings.map((listing) => (
              <li className="seller-listing" key={listing.id}>
                <div>
                  <span className="seller-listing__status">{statusLabels[listing.status] ?? "Estado actualizado"}</span>
                  <h3>{listing.title}</h3>
                  <p>{formatMxn(listing.price_mxn_minor)}</p>
                </div>
                <div className="seller-listing__actions">
                  <Link className="button button--secondary button--small" href={`/cuenta/publicaciones/${listing.id}/editar`}>
                    Administrar
                  </Link>
                  <form action={duplicateListingAction.bind(null, listing.id)}>
                    <button className="button button--secondary button--small" type="submit">Duplicar como borrador</button>
                  </form>
                </div>
                {listing.status === "active" ? <ExternalCloseForm listingId={listing.id} /> : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="empty-state">Aún no has guardado artículos.</p>
        )}
        {!canPublish ? <p className="field-hint">Tus borradores se conservan mientras completas la verificación.</p> : null}
      </section>
    </section>
  );
}
