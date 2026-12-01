import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { getCurrentPublicIdentity } from "@/features/auth/dal";
import { FavoriteControl } from "@/features/favorites/favorite-control";
import { getFavoriteListingIds } from "@/features/favorites/repository";
import { getPublicMarketplaceListing } from "@/features/search/repository";
import { recordPublicListingDetailView } from "@/features/search/view-metrics";
import { circularityLabels, conditionLabels, formatListingDate, formatMxn } from "@/features/search/presentation";
import { ListingContact } from "@/features/messaging/listing-contact";
import { getListingConversationContactState } from "@/features/messaging/repository";
import { ApproximateLocationMap } from "@/features/listings/approximate-location-map";

/* eslint-disable @next/next/no-img-element -- Private product images use short-lived Storage URLs; image optimization follows in Phase 17. */

type ListingPageProps = {
  params: Promise<{ listingId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: ListingPageProps): Promise<Metadata> {
  const { listingId } = await params;
  const parsedId = z.string().uuid().safeParse(listingId);
  if (!parsedId.success) return { title: "Artículo no encontrado", robots: { index: false, follow: false } };
  const listing = await getPublicMarketplaceListing(parsedId.data);
  if (!listing) return { title: "Artículo no encontrado", robots: { index: false, follow: false } };
  return {
    title: listing.title,
    description: listing.description.slice(0, 160),
    alternates: { canonical: `/publicaciones/${listing.id}` },
  };
}

export default async function PublicListingPage({ params, searchParams }: ListingPageProps) {
  const { listingId } = await params;
  const parsedId = z.string().uuid().safeParse(listingId);
  if (!parsedId.success) notFound();

  const [listing, identity, rawParams] = await Promise.all([
    getPublicMarketplaceListing(parsedId.data),
    getCurrentPublicIdentity(),
    searchParams,
  ]);
  if (!listing) notFound();
  const isOwnListing = identity?.profile.username === listing.seller_username;
  if (!isOwnListing) after(() => recordPublicListingDetailView(listing.id));
  const [favoriteIds, contactState] = await Promise.all([
    identity ? getFavoriteListingIds(identity.userId, [listing.id]) : Promise.resolve(new Set<string>()),
    identity && !isOwnListing
      ? getListingConversationContactState(listing.id, identity.userId)
      : Promise.resolve({ canMessage: false, conversationId: null }),
  ]);
  const favoriteStatus = Array.isArray(rawParams.favorito) ? rawParams.favorito[0] : rawParams.favorito;
  const conversationStatus = Array.isArray(rawParams.conversacion) ? rawParams.conversacion[0] : rawParams.conversacion;
  const purchaseStatus = Array.isArray(rawParams.compra) ? rawParams.compra[0] : rawParams.compra;

  const location = [listing.municipality, listing.state].filter(Boolean).join(", ");

  return (
    <main className="container listing-detail" id="contenido">
      <nav aria-label="Ruta de navegación" className="listing-detail__breadcrumbs">
        <Link href="/publicaciones">Artículos</Link>
        <span aria-hidden="true">/</span>
        <Link href={`/publicaciones?category=${listing.category_id}`}>{listing.category_name}</Link>
      </nav>

      <article className="listing-detail__layout">
        <div className="listing-detail__columns">
          <div className="listing-detail__main-column">
            <section aria-label={`Fotografías de ${listing.title}`} className="listing-gallery">
              {listing.images.length ? listing.images.map((image) => (
                <figure className="listing-gallery__item" key={image.id}>
                  {image.signedUrl ? (
                    <img alt={image.alt_text || `Fotografía de ${listing.title}`} fetchPriority={listing.images[0]?.id === image.id ? "high" : "auto"} height={image.height} loading={listing.images[0]?.id === image.id ? "eager" : "lazy"} src={image.signedUrl} width={image.width} />
                  ) : <div className="listing-gallery__unavailable">La fotografía no está disponible ahora.</div>}
                </figure>
              )) : <div className="listing-gallery__unavailable">Este artículo no tiene fotografías disponibles.</div>}
            </section>

            <section aria-labelledby="listing-description-title" className="listing-detail__section listing-detail__description-card">
              <h2 id="listing-description-title">Descripción</h2>
              <p className="listing-detail__description">{listing.description}</p>
            </section>

            <section aria-labelledby="listing-facts-title" className="listing-detail__section listing-detail__facts-card">
              <h2 id="listing-facts-title">Detalles del artículo</h2>
              <dl className="listing-detail__facts">
                <div><dt>Estado físico</dt><dd>{conditionLabels[listing.physical_condition] ?? listing.physical_condition}</dd></div>
                <div><dt>Circularidad</dt><dd>{circularityLabels[listing.circularity_type] ?? listing.circularity_type}</dd></div>
                {listing.brand ? <div><dt>Marca</dt><dd>{listing.brand}</dd></div> : null}
                {listing.weight_grams ? <div><dt>Peso aproximado</dt><dd>{new Intl.NumberFormat("es-MX").format(listing.weight_grams)} g</dd></div> : null}
                <div><dt>Entrega</dt><dd>{listing.delivery_options.map((option) => option === "pickup" ? "Entrega en punto acordado" : option === "shipping" ? "Envío" : "Entrega local").join(", ")}</dd></div>
                <div><dt>Publicado</dt><dd>{formatListingDate(listing.created_at)}</dd></div>
              </dl>
            </section>
          </div>

          <aside aria-label="Información del artículo y del vendedor" className="listing-detail__side-column">
            <section aria-labelledby="listing-title" className="listing-detail__summary">
              <h1 id="listing-title">{listing.title}</h1>
              <p className="listing-detail__price">{formatMxn(listing.price_mxn_minor)}</p>
              <p className="field-hint">Precio por unidad</p>
              {purchaseStatus === "no-disponible" ? <p className="field-error" role="alert">El artículo ya no está disponible o tu cuenta no reúne los requisitos para comprarlo.</p> : null}
              {purchaseStatus === "precio-cambio" ? <p className="field-error" role="alert">El precio cambió antes de confirmar. Revisa el importe actualizado antes de continuar.</p> : null}
              {purchaseStatus === "espera" ? <p className="field-error" role="alert">No se pudo iniciar la operación ahora. Espera un momento e inténtalo otra vez.</p> : null}
              {purchaseStatus === "error" ? <p className="field-error" role="alert">No se pudo iniciar la compra. Inténtalo de nuevo.</p> : null}
              {listing.wholesale_min_quantity && listing.wholesale_price_mxn_minor !== null ? (
                <p className="listing-detail__wholesale">Precio de mayoreo desde {listing.wholesale_min_quantity} unidades: <strong>{formatMxn(listing.wholesale_price_mxn_minor)} por unidad</strong></p>
              ) : null}
              {listing.is_price_negotiable ? <p className="listing-detail__negotiable">Precio negociable</p> : null}
              {!isOwnListing ? <div className="listing-detail__purchase">
                {identity && contactState.canMessage ? <Link className="button button--primary listing-detail__contact-link" href={`/cuenta/checkout/${listing.id}`}>Comprar ahora</Link>
                  : !identity ? <Link className="button button--primary listing-detail__contact-link" href={`/iniciar-sesion?next=${encodeURIComponent(`/cuenta/checkout/${listing.id}`)}`}>Inicia sesión para comprar</Link>
                    : <Link className="button button--primary listing-detail__contact-link" href="/cuenta/verificacion">Completar verificación para comprar</Link>}
                <p className="field-hint">El pago protegido no requiere datos bancarios y no realiza cargos.</p>
              </div> : null}
              {!isOwnListing ? <Link className="button button--primary listing-detail__contact-link" href="#contactar">Contactar al vendedor</Link> : null}
              {favoriteStatus === "added" ? <p className="form-feedback form-feedback--success" role="status">El artículo se agregó a tus favoritos.</p> : null}
              {favoriteStatus === "removed" ? <p className="form-feedback form-feedback--success" role="status">El artículo se quitó de tus favoritos.</p> : null}
              {favoriteStatus === "unavailable" ? <p className="field-error" role="alert">No se pudo guardar. El artículo dejó de estar disponible o pertenece a tu cuenta.</p> : null}
              {favoriteStatus === "error" ? <p className="field-error" role="alert">No se pudo actualizar tus favoritos. Inténtalo de nuevo.</p> : null}
              <FavoriteControl
                isAuthenticated={Boolean(identity)}
                isFavorite={favoriteIds.has(listing.id)}
                isOwnListing={isOwnListing}
                listingId={listing.id}
                listingTitle={listing.title}
                returnTo={`/publicaciones/${listing.id}`}
              />
            </section>

            <section aria-labelledby="listing-seller-title" className="listing-seller-card">
              <div aria-hidden="true" className="listing-seller-card__avatar">
                {listing.sellerAvatarUrl ? <img alt="" height="56" src={listing.sellerAvatarUrl} width="56" /> : <span>{listing.seller_display_name.trim().slice(0, 1).toLocaleUpperCase("es-MX") || "P"}</span>}
              </div>
              <h2 id="listing-seller-title">
                <Link href={`/perfil/${listing.seller_username}`}>{listing.seller_display_name}</Link>
              </h2>
              {listing.seller_verified ? <p className="verified-badge">Identidad verificada</p> : null}
              {location ? <p>{location}</p> : <p>Ubicación aproximada no indicada.</p>}
            </section>

            <section aria-labelledby="listing-location-title" className="listing-detail__section listing-location-card">
              <div className="listing-location-card__heading">
                <h2 id="listing-location-title">Zona aproximada</h2>
                <p>{listing.approximateLocation?.is_reference_location
                  ? "Punto de referencia compartido en Ciudad de México para publicaciones anteriores."
                  : location ? "La ubicación se redondea a una zona de aproximadamente 1 km." : "El vendedor no indicó una zona para el mapa."}</p>
              </div>
              {listing.approximateLocation ? (
                <ApproximateLocationMap
                  coordinates={{ latitude: listing.approximateLocation.latitude, longitude: listing.approximateLocation.longitude }}
                  label={`Mapa con la zona aproximada de ${listing.title}`}
                />
              ) : <p className="listing-location-card__empty">No hay un mapa para esta publicación.</p>}
            </section>

            <ListingContact
              canMessage={contactState.canMessage}
              conversationId={contactState.conversationId}
              feedback={conversationStatus}
              isAuthenticated={Boolean(identity)}
              isOwnListing={isOwnListing}
              listingId={listing.id}
              listingTitle={listing.title}
              wholesaleMinQuantity={listing.wholesale_min_quantity}
            />
            <Link className="quiet-link listing-detail__report" href={`/publicaciones/${listing.id}/denunciar`}>Denunciar esta publicación</Link>
          </aside>
        </div>
      </article>
    </main>
  );
}
