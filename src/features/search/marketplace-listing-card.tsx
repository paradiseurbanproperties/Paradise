'use client';

import Link from "next/link";
import { FavoriteControl } from "@/features/favorites/favorite-control";
import type { MarketplaceListingWithAssets } from "@/features/search/repository";
import { circularityLabels, conditionLabels, formatMxn } from "@/features/search/presentation";

/* eslint-disable @next/next/no-img-element -- These private product files are served with short-lived signed URLs. */

export function MarketplaceListingCard({ listing, isAuthenticated, isFavorite, isOwnListing, returnTo, distanceKm }: {
  listing: MarketplaceListingWithAssets;
  isAuthenticated: boolean;
  isFavorite: boolean;
  isOwnListing: boolean;
  returnTo: string;
  distanceKm?: number;
}) {
  const location = [listing.municipality, listing.state].filter(Boolean).join(", ");

  return (
    <article className="marketplace-card">
      <Link aria-label={`Ver ${listing.title}`} className="marketplace-card__image" href={`/publicaciones/${listing.id}`}>
        {listing.imageUrl ? (
          <img alt={listing.primary_image_alt || `Fotografía de ${listing.title}`} height={listing.primary_image_height ?? 900} src={listing.imageUrl} width={listing.primary_image_width ?? 1200} />
        ) : <span>Fotografía no disponible</span>}
      </Link>
      <div className="marketplace-card__body">
        <Link className="marketplace-card__category" href={`/publicaciones?category=${listing.category_id}`}>{listing.category_name}</Link>
        <h2><Link href={`/publicaciones/${listing.id}`}>{listing.title}</Link></h2>
        <p className="marketplace-card__price">{formatMxn(listing.price_mxn_minor)} <span>por unidad</span></p>
        {listing.wholesale_min_quantity && listing.wholesale_price_mxn_minor !== null ? (
          <p className="marketplace-card__wholesale">Mayoreo desde {listing.wholesale_min_quantity}: {formatMxn(listing.wholesale_price_mxn_minor)} por unidad</p>
        ) : null}
        <p className="marketplace-card__condition">{conditionLabels[listing.physical_condition] ?? listing.physical_condition} · {circularityLabels[listing.circularity_type] ?? listing.circularity_type}</p>
        {location ? <p className="marketplace-card__location">{location}</p> : null}
        {distanceKm !== undefined ? <p className="marketplace-card__location">{distanceKm < 1 ? "A menos de 1 km" : `Aproximadamente ${distanceKm} km`}</p> : null}
        <p className="marketplace-card__seller">
          <Link aria-label={`Ver perfil de ${listing.seller_display_name}`} className="marketplace-card__seller-avatar" href={`/perfil/${listing.seller_username}`}>
            {listing.sellerAvatarUrl ? <img alt="" height="36" loading="lazy" src={listing.sellerAvatarUrl} width="36" /> : <span aria-hidden="true">{listing.seller_display_name.trim().slice(0, 1).toLocaleUpperCase("es-MX") || "P"}</span>}
          </Link>
          <span className="marketplace-card__seller-info">
            <Link href={`/perfil/${listing.seller_username}`}>{listing.seller_display_name}</Link>
            {listing.seller_verified ? <span className="verified-badge">Identidad verificada</span> : null}
          </span>
        </p>
        <FavoriteControl
          isAuthenticated={isAuthenticated}
          isFavorite={isFavorite}
          isOwnListing={isOwnListing}
          listingId={listing.id}
          listingTitle={listing.title}
          returnTo={returnTo}
        />
      </div>
    </article>
  );
}
