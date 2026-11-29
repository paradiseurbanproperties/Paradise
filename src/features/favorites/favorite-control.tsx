import Link from "next/link";
import { addFavoriteAction, removeFavoriteAction } from "@/features/favorites/actions";

export function FavoriteControl({
  listingId,
  listingTitle,
  isAuthenticated,
  isFavorite,
  isOwnListing,
  returnTo,
}: {
  listingId: string;
  listingTitle: string;
  isAuthenticated: boolean;
  isFavorite: boolean;
  isOwnListing: boolean;
  returnTo: string;
}) {
  if (isOwnListing) {
    return <Link className="button button--secondary button--small" href={`/cuenta/publicaciones/${listingId}/editar`}>Editar artículo</Link>;
  }

  if (!isAuthenticated) {
    return <Link className="favorite-login-link" href={`/iniciar-sesion?next=${encodeURIComponent(returnTo)}`}>Inicia sesión para guardar</Link>;
  }

  return (
    <form action={isFavorite ? removeFavoriteAction : addFavoriteAction} className="favorite-control">
      <input name="listingId" type="hidden" value={listingId} />
      <input name="returnTo" type="hidden" value={returnTo} />
      <button
        aria-label={`${isFavorite ? "Quitar" : "Guardar"} ${listingTitle} ${isFavorite ? "de" : "en"} favoritos`}
        aria-pressed={isFavorite}
        className="button button--secondary button--small"
        type="submit"
      >
        <span aria-hidden="true">{isFavorite ? "★" : "☆"}</span>
        {isFavorite ? "Guardado" : "Guardar"}
      </button>
    </form>
  );
}
