import { notFound } from "next/navigation";
import { platformTimeZone } from "@/config/locale";
import { moderateListingAction } from "@/features/listings/actions";
import { getPendingListingsForModeration } from "@/features/listings/moderation-repository";

export const metadata = { title: "Moderación de publicaciones" };

const rejectionReasons = [
  ["prohibited_item", "Artículo prohibido"],
  ["incomplete_listing", "Información incompleta"],
  ["image_policy", "Las fotos incumplen la política"],
  ["other", "Otro motivo"],
] as const;

const conditionLabels: Record<string, string> = {
  new: "Nuevo",
  like_new: "Como nuevo",
  good: "Buen estado",
  fair: "Estado regular",
  for_parts: "Para reparar o piezas",
};

const circularityLabels: Record<string, string> = {
  reused: "Reutilizado",
  restored: "Restaurado",
  refurbished: "Reacondicionado",
  recycled_material: "Material reciclado",
  reusable_material: "Material reutilizable",
};

export default async function ListingModerationPage({
  searchParams,
}: {
  searchParams: Promise<{ review?: string }>;
}) {
  const query = await searchParams;
  const result = await getPendingListingsForModeration();
  if (!result.authorized) notFound();

  return (
    <section className="admin-listing-reviews" aria-labelledby="listing-review-title">
      <p className="eyebrow">Administración · MFA AAL2</p>
      <h1 id="listing-review-title">Moderación de publicaciones.</h1>
      <p className="auth-card__intro">Revisa artículos antes de hacerlos visibles en el marketplace. Las fotos se sirven con enlaces privados de corta duración. La decisión se valida de nuevo en Postgres.</p>
      {query.review === "saved" && <p className="form-feedback form-feedback--success" role="status">La decisión quedó registrada en el historial de la publicación.</p>}
      {query.review === "error" && <p className="field-error" role="alert">No se pudo guardar la decisión. La publicación puede haber cambiado de estado o ser tuya.</p>}
      {query.review === "invalid" && <p className="field-error" role="alert">La solicitud de revisión no es válida.</p>}
      {query.review === "unauthorized" && <p className="field-error" role="alert">Se requiere una sesión administrativa con MFA.</p>}
      {result.error && <p className="field-error" role="alert">No se pudo cargar la cola de publicaciones.</p>}
      {result.imagesError && <p className="privacy-notice" role="status">No se pudieron cargar algunas fotos. Puedes revisar los datos del artículo sin ellas.</p>}
      {!result.error && result.listings.length === 0 && <p className="empty-state">No hay publicaciones pendientes de revisión.</p>}
      <div className="listing-review-queue">
        {result.listings.map((listing) => (
          <article className="listing-review-card" key={listing.id}>
            <header className="listing-review-card__header">
              <div>
                <p className="eyebrow">{listing.categoryName}</p>
                <h2>{listing.title}</h2>
                <p className="field-hint">Vendedor: {listing.sellerName}{listing.sellerUsername ? ` · @${listing.sellerUsername}` : ""}</p>
                <p className="field-hint">Enviada: {new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short", timeZone: platformTimeZone }).format(new Date(listing.createdAt))}</p>
              </div>
              <p className="listing-review-price">{new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(listing.priceMxnMinor / 100)}</p>
            </header>
            <p className="listing-review-description">{listing.description}</p>
            <dl className="listing-review-facts">
              <div><dt>Condición</dt><dd>{conditionLabels[listing.physicalCondition] ?? listing.physicalCondition}</dd></div>
              <div><dt>Circularidad</dt><dd>{circularityLabels[listing.circularityType] ?? listing.circularityType}</dd></div>
              <div><dt>Ubicación aproximada</dt><dd>{[listing.municipality, listing.state].filter(Boolean).join(", ") || "No indicada"}</dd></div>
            </dl>
            {listing.images.length ? (
              <ul className="listing-review-images" aria-label={`Fotos de ${listing.title}`}>
                {listing.images.map((image, index) => image.signedUrl ? (
                  <li key={image.id}>
                    {/* Las URL firmadas son privadas y duran cinco minutos. */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={image.signedUrl} width={image.width} height={image.height} alt={image.altText || `Foto ${index + 1} de ${listing.title}`} />
                  </li>
                ) : null)}
              </ul>
            ) : <p className="field-hint">Esta publicación no tiene fotos.</p>}
            <div className="listing-review-actions">
              <form action={moderateListingAction}>
                <input name="listingId" type="hidden" value={listing.id} />
                <input name="action" type="hidden" value="approve" />
                <button className="button button--primary" type="submit">Aprobar y publicar</button>
              </form>
              <form action={moderateListingAction}>
                <input name="listingId" type="hidden" value={listing.id} />
                <input name="action" type="hidden" value="reject" />
                <label className="form-field" htmlFor={`reason-${listing.id}`}>
                  <span>Motivo de rechazo</span>
                  <select defaultValue="image_policy" id={`reason-${listing.id}`} name="reasonCode">
                    {rejectionReasons.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </label>
                <button className="button button--secondary" type="submit">Rechazar publicación</button>
              </form>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
