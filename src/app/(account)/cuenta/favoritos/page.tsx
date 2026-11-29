import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { platformTimeZone } from "@/config/locale";
import { FavoriteControl } from "@/features/favorites/favorite-control";
import { favoritePageSize, getMyFavorites } from "@/features/favorites/repository";
import { getCurrentIdentity } from "@/features/auth/dal";
import { MarketplaceListingCard } from "@/features/search/marketplace-listing-card";

export const metadata: Metadata = {
  title: "Mis favoritos",
  robots: { index: false, follow: false },
};

function parsePage(value: string | string[] | undefined) {
  if (typeof value !== "string" || !/^[1-9]\d{0,3}$/.test(value)) return 1;
  return Number(value);
}

function favoritesHref(page: number, status?: string) {
  const query = new URLSearchParams();
  if (page > 1) query.set("page", String(page));
  if (status) query.set("favorito", status);
  const suffix = query.toString();
  return suffix ? `/cuenta/favoritos?${suffix}` : "/cuenta/favoritos";
}

export default async function FavoritesPage({
  searchParams,
}: {
  searchParams: Promise<{ favorito?: string | string[]; page?: string | string[] }>;
}) {
  const [identity, query] = await Promise.all([getCurrentIdentity(), searchParams]);
  if (!identity) redirect("/iniciar-sesion?next=/cuenta/favoritos");

  const page = parsePage(query.page);
  const status = Array.isArray(query.favorito) ? query.favorito[0] : query.favorito;
  const favorites = await getMyFavorites(identity.userId, page);
  const pageCount = Math.max(1, Math.ceil(favorites.totalCount / favoritePageSize));
  if (page > pageCount) redirect(favoritesHref(pageCount, status));

  return (
    <section aria-labelledby="favorites-title" className="account-card account-card--wide">
      <p className="eyebrow">Tu cuenta</p>
      <h1 id="favorites-title">Mis favoritos.</h1>
      <p className="auth-card__intro">Los artículos guardados solo son visibles para ti. Si una publicación deja de estar disponible, podrás quitarla de esta lista.</p>
      {status === "removed" ? <p className="form-feedback form-feedback--success" role="status">El artículo se quitó de tus favoritos.</p> : null}
      {status === "added" ? <p className="form-feedback form-feedback--success" role="status">El artículo se agregó a tus favoritos.</p> : null}
      {status === "error" ? <p className="field-error" role="alert">No se pudo actualizar tus favoritos. Inténtalo de nuevo.</p> : null}
      {!favorites.entries.length ? (
        <div className="empty-state favorites-empty">
          <p>Aún no guardas artículos.</p>
          <Link className="button button--primary" href="/publicaciones">Explorar artículos</Link>
        </div>
      ) : (
        <div className="marketplace-grid favorites-grid">
          {favorites.entries.map((favorite) => favorite.listing ? (
            <MarketplaceListingCard
              isAuthenticated
              isFavorite
              isOwnListing={favorite.listing.seller_username === identity.profile.username}
              key={favorite.listingId}
              listing={favorite.listing}
              returnTo={favoritesHref(page)}
            />
          ) : (
            <article className="favorite-unavailable" key={favorite.listingId}>
              <p className="eyebrow">Ya no disponible</p>
              <h2>Esta publicación ya no está activa.</h2>
              <p>La guardaste el {new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeZone: platformTimeZone }).format(new Date(favorite.createdAt))}. Puedes quitarla de tus favoritos.</p>
              <FavoriteControl
                isAuthenticated
                isFavorite
                isOwnListing={false}
                listingId={favorite.listingId}
                listingTitle="publicación no disponible"
                returnTo={favoritesHref(page)}
              />
            </article>
          ))}
        </div>
      )}
      {pageCount > 1 ? (
        <nav aria-label="Paginación de favoritos" className="favorites-pagination">
          {page > 1 ? <Link className="button button--secondary button--small" href={favoritesHref(page - 1)}>Anterior</Link> : <span />}
          <span aria-current="page">Página {page} de {pageCount}</span>
          {page < pageCount ? <Link className="button button--secondary button--small" href={favoritesHref(page + 1)}>Siguiente</Link> : <span />}
        </nav>
      ) : null}
      <Link className="quiet-link favorites-back" href="/cuenta">Volver a mi cuenta</Link>
    </section>
  );
}
