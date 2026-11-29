import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { EditListingForm } from "@/features/listings/edit-listing-form";
import { ListingTransitionForm } from "@/features/listings/listing-transition-form";
import { ListingImageManager } from "@/features/listings/listing-image-manager";
import { canCurrentUserPublishListings, getActiveCategories, getSellerListing, getSellerListingImages } from "@/features/listings/repository";
import { getCurrentIdentity } from "@/features/auth/dal";

type EditListingPageProps = { params: Promise<{ listingId: string }> };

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

export default async function EditListingPage({ params }: EditListingPageProps) {
  const { listingId } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(listingId)) notFound();

  const identity = await getCurrentIdentity();
  if (!identity) redirect(`/iniciar-sesion?next=${encodeURIComponent(`/cuenta/publicaciones/${listingId}/editar`)}`);

  const [listing, categories, canPublish, images] = await Promise.all([
    getSellerListing(listingId, identity.userId),
    getActiveCategories(),
    canCurrentUserPublishListings(),
    getSellerListingImages(listingId),
  ]);
  if (!listing) notFound();

  const canEdit = ["draft", "paused", "rejected"].includes(listing.status);

  return (
    <section aria-labelledby="listing-edit-title" className="account-card listing-manager" id="contenido">
      <Link className="quiet-link" href="/cuenta/publicaciones">← Volver a mis publicaciones</Link>
      <p className="eyebrow">{statusLabels[listing.status] ?? "Publicación"}</p>
      <h1 id="listing-edit-title">Administra tu artículo.</h1>
      {canEdit ? (
        <>
          <p className="auth-card__intro">Los cambios se guardan en el borrador. El estado comercial solo cambia mediante acciones autorizadas.</p>
          <EditListingForm categories={categories} listing={listing} />
        </>
      ) : (
        <p className="auth-card__intro">Este artículo no admite cambios mientras está {statusLabels[listing.status]?.toLocaleLowerCase("es-MX") ?? "en su estado actual"}.</p>
      )}

      <ListingImageManager editable={canEdit} images={images} listingId={listing.id} />

      <section aria-labelledby="listing-actions-title" className="listing-manager__section">
        <h2 id="listing-actions-title">Estado y acciones</h2>
        {listing.status === "active" ? <ListingTransitionForm action="pause" label="Pausar publicación" listingId={listing.id} /> : null}
        {["draft", "paused", "rejected"].includes(listing.status) ? (
          <>
            <ListingTransitionForm action="submit_for_review" canPublish={canPublish} label="Enviar a revisión" listingId={listing.id} />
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
