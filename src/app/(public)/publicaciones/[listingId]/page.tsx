import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { getPublicMarketplaceListing } from "@/features/search/repository";
import { circularityLabels, conditionLabels, formatListingDate, formatMxn } from "@/features/search/presentation";

/* eslint-disable @next/next/no-img-element -- Private product images use short-lived Storage URLs; image optimization follows in Phase 17. */

export const metadata: Metadata = {
  title: "Artículo",
  description: "Consulta los detalles de un artículo disponible en Paradise.",
};

type ListingPageProps = { params: Promise<{ listingId: string }> };

export default async function PublicListingPage({ params }: ListingPageProps) {
  const { listingId } = await params;
  const parsedId = z.string().uuid().safeParse(listingId);
  if (!parsedId.success) notFound();

  const listing = await getPublicMarketplaceListing(parsedId.data);
  if (!listing) notFound();

  const location = [listing.municipality, listing.state].filter(Boolean).join(", ");

  return (
    <main className="container listing-detail" id="contenido">
      <nav aria-label="Ruta de navegación" className="listing-detail__breadcrumbs">
        <Link href="/publicaciones">Artículos</Link>
        <span aria-hidden="true">/</span>
        <Link href={`/publicaciones?category=${listing.category_id}`}>{listing.category_name}</Link>
      </nav>

      <article className="listing-detail__layout">
        <section aria-label={`Fotografías de ${listing.title}`} className="listing-gallery">
          {listing.images.length ? listing.images.map((image) => (
            <figure className="listing-gallery__item" key={image.id}>
              {image.signedUrl ? (
                <img alt={image.alt_text || `Fotografía de ${listing.title}`} fetchPriority={listing.images[0]?.id === image.id ? "high" : "auto"} height={image.height} loading={listing.images[0]?.id === image.id ? "eager" : "lazy"} src={image.signedUrl} width={image.width} />
              ) : <div className="listing-gallery__unavailable">La fotografía no está disponible ahora.</div>}
            </figure>
          )) : <div className="listing-gallery__unavailable">Este artículo no tiene fotografías disponibles.</div>}
        </section>

        <div className="listing-detail__content">
          <p className="eyebrow">{listing.category_name}</p>
          <h1>{listing.title}</h1>
          <p className="listing-detail__price">{formatMxn(listing.price_mxn_minor)}</p>
          {listing.is_price_negotiable ? <p className="listing-detail__negotiable">Precio negociable</p> : null}

          <section aria-labelledby="listing-description-title" className="listing-detail__section">
            <h2 id="listing-description-title">Descripción</h2>
            <p className="listing-detail__description">{listing.description}</p>
          </section>

          <section aria-labelledby="listing-facts-title" className="listing-detail__section">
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

          <section aria-labelledby="listing-seller-title" className="listing-seller-card">
            <p className="eyebrow">Vendedor</p>
            <h2 id="listing-seller-title">
              <Link href={`/perfil/${listing.seller_username}`}>{listing.seller_display_name}</Link>
            </h2>
            {listing.seller_verified ? <p className="verified-badge">Identidad verificada</p> : null}
            {location ? <p>{location} <span className="field-hint">(zona aproximada)</span></p> : <p>Ubicación aproximada no indicada.</p>}
          </section>

          <p className="listing-detail__availability">Esta publicación está activa. La mensajería y las transacciones se habilitarán cuando esos módulos estén implementados.</p>
          <Link className="quiet-link listing-detail__report" href={`/publicaciones/${listing.id}/denunciar`}>Denunciar esta publicación</Link>
        </div>
      </article>
    </main>
  );
}
