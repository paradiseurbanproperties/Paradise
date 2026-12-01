import type { Metadata } from "next";
import { getCurrentPublicIdentity } from "@/features/auth/dal";
import { getFavoriteListingIds } from "@/features/favorites/repository";
import { MarketplaceListingCard } from "@/features/search/marketplace-listing-card";
import { getWholesaleMarketplaceListings } from "@/features/search/repository";

export const metadata: Metadata = {
  title: "Ventas al mayoreo",
  description: "Ofertas de Paradise con precios preferenciales por volumen y cotización directa al vendedor.",
  alternates: { canonical: "/mayoreo" },
};

export default async function WholesalePage() {
  const [listings, identity] = await Promise.all([
    getWholesaleMarketplaceListings().catch(() => []),
    getCurrentPublicIdentity().catch(() => null),
  ]);
  const favoriteIds = identity && listings.length
    ? await getFavoriteListingIds(identity.userId, listings.map(({ id }) => id)).catch(() => new Set<string>())
    : new Set<string>();

  return (
    <main className="site-main catalog-page container" id="contenido">
      <header className="catalog-heading">
        <p className="eyebrow">Empresas · escuelas · instituciones</p>
        <h1>Compra por volumen.</h1>
        <p>Consulta precios preferenciales publicados por vendedores y pide una cotización directamente desde cada artículo. La plataforma no procesa pagos reales.</p>
      </header>
      {listings.length ? (
        <div className="marketplace-grid">
          {listings.map((listing) => <MarketplaceListingCard
            isAuthenticated={Boolean(identity)}
            isFavorite={favoriteIds.has(listing.id)}
            isOwnListing={identity?.profile.username === listing.seller_username}
            key={listing.id}
            listing={listing}
            returnTo="/mayoreo"
          />)}
        </div>
      ) : <p className="impact-empty">Aún no hay publicaciones con precio de mayoreo.</p>}
    </main>
  );
}
