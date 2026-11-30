/* eslint-disable @next/next/no-img-element -- Private signed Storage URLs are short-lived and bypass the image optimizer. */

import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { platformTimeZone } from "@/config/locale";
import { EditListingForm } from "@/features/listings/edit-listing-form";
import { ListingTransitionForm } from "@/features/listings/listing-transition-form";
import { ListingImageManager } from "@/features/listings/listing-image-manager";
import { ListingLocationManager } from "@/features/listings/listing-location-manager";
import { canCurrentUserPublishListings, getActiveCategories, getSellerListing, getSellerListingApproximateLocation, getSellerListingImages, getSellerListingPriceHistory } from "@/features/listings/repository";
import { getCurrentIdentity } from "@/features/auth/dal";
import { getListingImageLimit } from "@/features/listings/image-settings-repository";

type EditListingPageProps = {
  params: Promise<{ listingId: string }>;
  searchParams?: Promise<{ duplicated?: string }>;
};

export const metadata = { title: "Administrar publicación" };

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

const conditionLabels: Record<string, string> = {
  new: "Nuevo",
  like_new: "Como nuevo",
  good: "Buen estado",
  fair: "Estado aceptable",
  for_parts: "Para reparar o piezas",
};

const circularityLabels: Record<string, string> = {
  reused: "Reutilizado",
  restored: "Restaurado",
  refurbished: "Reacondicionado",
  recycled_material: "Hecho con materiales reciclados",
  reusable_material: "Material reutilizable",
};

function formatPriceDate(value: string) {
  return new Intl.DateTimeFormat("es-MX", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: platformTimeZone,
  }).format(new Date(value));
}

function formatMxn(minorUnits: number) {
  return new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(minorUnits / 100);
}

export default async function EditListingPage({ params, searchParams }: EditListingPageProps) {
  const { listingId } = await params;
  const query = searchParams ? await searchParams : {};
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(listingId)) notFound();

  const identity = await getCurrentIdentity();
  if (!identity) redirect(`/iniciar-sesion?next=${encodeURIComponent(`/cuenta/publicaciones/${listingId}/editar`)}`);

  const [listing, categories, canPublish, images, priceHistory, imageLimit] = await Promise.all([
    getSellerListing(listingId, identity.userId),
    getActiveCategories(),
    canCurrentUserPublishListings(),
    getSellerListingImages(listingId),
    getSellerListingPriceHistory(listingId),
    getListingImageLimit(),
  ]);
  if (!listing) notFound();
  const approximateLocation = listing.status === "active"
    ? await getSellerListingApproximateLocation(listing.id, identity.userId)
    : null;

  const canEdit = ["draft", "paused", "rejected"].includes(listing.status);

  return (
    <section aria-labelledby="listing-edit-title" className="account-card listing-manager" id="contenido">
      <Link className="quiet-link" href="/cuenta/publicaciones">← Volver a mis publicaciones</Link>
      <p className="eyebrow">{statusLabels[listing.status] ?? "Publicación"}</p>
      <h1 id="listing-edit-title">Administra tu artículo.</h1>
      {query.duplicated === "1" ? (
        <p className="field-hint" role="status">Se creó una copia como borrador. El contenido del artículo se copió; agrega de nuevo las fotos que quieras usar.</p>
      ) : null}
      {canEdit ? (
        <>
          <p className="auth-card__intro">Los cambios se guardan en el borrador. El estado comercial solo cambia mediante acciones autorizadas.</p>
          <EditListingForm categories={categories} listing={listing} />
        </>
      ) : (
        <p className="auth-card__intro">Este artículo no admite cambios mientras está {statusLabels[listing.status]?.toLocaleLowerCase("es-MX") ?? "en su estado actual"}.</p>
      )}

      <ListingImageManager editable={canEdit} imageLimit={imageLimit} images={images} listingId={listing.id} />

      {listing.status === "active" ? (
        <ListingLocationManager
          initialLocation={approximateLocation}
          key={`${listing.id}:${approximateLocation?.latitude ?? "none"}:${approximateLocation?.longitude ?? "none"}`}
          listingId={listing.id}
        />
      ) : (
        <section aria-labelledby="listing-location-title" className="listing-manager__section">
          <h2 id="listing-location-title">Zona aproximada para búsqueda por distancia</h2>
          <p>Cuando la publicación esté activa, podrás compartir voluntariamente una zona aproximada para aparecer en búsquedas cercanas.</p>
        </section>
      )}

      <details className="listing-preview">
        <summary>Vista previa privada de la ficha</summary>
        <article aria-label="Vista previa del artículo" className="listing-preview__card">
          <p className="eyebrow">Vista previa privada</p>
          {images[0]?.signedUrl ? (
            <img alt={images[0].altText || `Foto de ${listing.title}`} height={images[0].height} src={images[0].signedUrl} width={images[0].width} />
          ) : <div aria-hidden="true" className="listing-preview__placeholder">Agrega una foto para completar la vista previa</div>}
          <p className="field-hint">{categories.find(({ id }) => id === listing.category_id)?.name ?? "Categoría no disponible"}</p>
          <h2>{listing.title}</h2>
          <p className="listing-preview__price">{formatMxn(listing.price_mxn_minor)}</p>
          <p>{conditionLabels[listing.physical_condition] ?? listing.physical_condition} · {circularityLabels[listing.circularity_type] ?? listing.circularity_type}</p>
          {listing.brand ? <p>Marca: {listing.brand}</p> : null}
          {listing.municipality || listing.state ? <p>{[listing.municipality, listing.state].filter(Boolean).join(", ")}</p> : null}
          <p>{listing.description}</p>
          <p className="field-hint">Esta vista solo es visible para ti. La publicación no está disponible en el catálogo público hasta aprobar la revisión.</p>
        </article>
      </details>

      <section aria-labelledby="listing-price-history-title" className="listing-manager__section">
        <h2 id="listing-price-history-title">Historial de precios</h2>
        {priceHistory.length ? (
          <ol className="listing-price-history">
            {priceHistory.map((entry, index) => (
              <li key={`${entry.changed_at}-${index}`}>
                <time dateTime={entry.changed_at}>{formatPriceDate(entry.changed_at)}</time>
                <span>{entry.previous_price_mxn_minor === null ? "Precio inicial" : "Precio actualizado"}</span>
                {entry.previous_price_mxn_minor !== null ? (
                  <p>{formatMxn(entry.previous_price_mxn_minor)} → {formatMxn(entry.new_price_mxn_minor)}</p>
                ) : <p>{formatMxn(entry.new_price_mxn_minor)}</p>}
              </li>
            ))}
          </ol>
        ) : <p className="empty-state">Aún no hay cambios de precio.</p>}
      </section>

      <section aria-labelledby="listing-actions-title" className="listing-manager__section">
        <h2 id="listing-actions-title">Estado y acciones</h2>
        {listing.status === "active" ? <ListingTransitionForm action="pause" label="Pausar publicación" listingId={listing.id} /> : null}
        {["draft", "paused", "rejected"].includes(listing.status) ? (
          <>
            <ListingTransitionForm action="submit_for_review" canPublish={canPublish} label={listing.status === "paused" ? "Reactivar y enviar a revisión" : "Enviar a revisión"} listingId={listing.id} />
            <ListingTransitionForm action="archive" label="Archivar borrador" listingId={listing.id} />
          </>
        ) : null}
        {listing.status === "pending_review" ? <p className="empty-state">La publicación espera una decisión de moderación.</p> : null}
        {listing.status === "reserved" || listing.status === "sold" ? <p className="empty-state">La disponibilidad se administra desde el flujo de transacciones, que aún no está habilitado.</p> : null}
        {listing.status === "archived" ? <p className="empty-state">Esta publicación está archivada y no se puede reactivar desde esta etapa.</p> : null}
      </section>
    </section>
  );
}
