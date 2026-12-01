import type { Metadata } from "next";
import Link from "next/link";
import { getActiveCategories } from "@/features/listings/repository";
import { getCurrentPublicIdentity } from "@/features/auth/dal";
import { getFavoriteListingIds } from "@/features/favorites/repository";
import { MarketplaceListingCard } from "@/features/search/marketplace-listing-card";
import { NearbySearch } from "@/features/search/nearby-search";
import { searchMarketplaceListings } from "@/features/search/repository";
import { parseMarketplaceFilters, type MarketplaceFilters, type MarketplaceSearchParams } from "@/features/search/schemas";
import { circularityLabels, conditionLabels } from "@/features/search/presentation";

export const metadata: Metadata = {
  title: "Explorar artículos",
  description: "Encuentra artículos reutilizados, restaurados y recuperados en el marketplace Paradise.",
  alternates: { canonical: "/publicaciones" },
};

type MarketplacePageProps = { searchParams: Promise<MarketplaceSearchParams> };

function valueFromMinorUnits(value: number | undefined) {
  return value === undefined ? "" : (value / 100).toFixed(2);
}

function pageHref(filters: MarketplaceFilters, page: number) {
  const params = new URLSearchParams();
  if (filters.query) params.set("q", filters.query);
  if (filters.categoryId) params.set("category", filters.categoryId);
  if (filters.minPriceMinor !== undefined) params.set("min", valueFromMinorUnits(filters.minPriceMinor));
  if (filters.maxPriceMinor !== undefined) params.set("max", valueFromMinorUnits(filters.maxPriceMinor));
  if (filters.condition) params.set("condition", filters.condition);
  if (filters.circularity) params.set("circularity", filters.circularity);
  if (filters.verifiedOnly) params.set("verified", "1");
  if (filters.sort !== "newest") params.set("sort", filters.sort);
  if (filters.municipality) params.set("municipality", filters.municipality);
  if (filters.state) params.set("state", filters.state);
  if (filters.publishedFrom) params.set("from", filters.publishedFrom);
  if (filters.publishedTo) params.set("to", filters.publishedTo);
  params.set("page", String(page));
  return `/publicaciones?${params.toString()}`;
}

export default async function MarketplacePage({ searchParams }: MarketplacePageProps) {
  const rawParams = await searchParams;
  const parsed = parseMarketplaceFilters(rawParams);
  const [categories, result, identity] = await Promise.all([
    getActiveCategories(),
    searchMarketplaceListings(parsed.filters),
    getCurrentPublicIdentity(),
  ]);
  const favoriteIds = identity
    ? await getFavoriteListingIds(identity.userId, result.listings.map(({ id }) => id))
    : new Set<string>();
  const pageCount = Math.max(1, Math.ceil(result.totalCount / result.pageSize));
  const outOfRange = parsed.filters.page > pageCount && result.totalCount > 0;
  const currentPage = pageHref(parsed.filters, parsed.filters.page);
  const favoriteStatus = Array.isArray(rawParams.favorito) ? rawParams.favorito[0] : rawParams.favorito;

  return (
    <main className="catalog-page container" id="contenido">
      <header className="catalog-heading">
        <p className="eyebrow">Marketplace de economía circular</p>
        <h1>Artículos con una segunda vida.</h1>
        <p>Explora publicaciones reales de la comunidad. La ubicación que mostramos es aproximada.</p>
      </header>

      <form action="/publicaciones" className="catalog-filters" method="get" role="search">
        <div className="catalog-filters__grid">
          <label className="form-field catalog-filter--wide" htmlFor="catalog-query">
            <span>Buscar</span>
            <input autoComplete="off" id="catalog-query" maxLength={100} name="q" placeholder="Título o descripción" defaultValue={parsed.filters.query} />
          </label>
          <label className="form-field" htmlFor="catalog-category">
            <span>Categoría</span>
            <select defaultValue={parsed.filters.categoryId ?? ""} id="catalog-category" name="category">
              <option value="">Todas las categorías</option>
              {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
            </select>
          </label>
          <label className="form-field" htmlFor="catalog-condition">
            <span>Estado físico</span>
            <select defaultValue={parsed.filters.condition ?? ""} id="catalog-condition" name="condition">
              <option value="">Cualquier estado</option>
              {Object.entries(conditionLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="form-field" htmlFor="catalog-circularity">
            <span>Tipo de circularidad</span>
            <select defaultValue={parsed.filters.circularity ?? ""} id="catalog-circularity" name="circularity">
              <option value="">Cualquier tipo</option>
              {Object.entries(circularityLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="form-field" htmlFor="catalog-min-price">
            <span>Precio mínimo (MXN)</span>
            <input id="catalog-min-price" inputMode="decimal" name="min" placeholder="0.00" defaultValue={valueFromMinorUnits(parsed.filters.minPriceMinor)} />
          </label>
          <label className="form-field" htmlFor="catalog-max-price">
            <span>Precio máximo (MXN)</span>
            <input id="catalog-max-price" inputMode="decimal" name="max" placeholder="Sin límite" defaultValue={valueFromMinorUnits(parsed.filters.maxPriceMinor)} />
          </label>
          <label className="form-field" htmlFor="catalog-municipality">
            <span>Municipio o zona</span>
            <input id="catalog-municipality" maxLength={120} name="municipality" defaultValue={parsed.filters.municipality} />
          </label>
          <label className="form-field" htmlFor="catalog-state">
            <span>Estado</span>
            <input id="catalog-state" maxLength={120} name="state" defaultValue={parsed.filters.state} />
          </label>
          <label className="form-field" htmlFor="catalog-published-from">
            <span>Publicado desde</span>
            <input id="catalog-published-from" name="from" type="date" defaultValue={parsed.filters.publishedFrom ?? ""} />
          </label>
          <label className="form-field" htmlFor="catalog-published-to">
            <span>Publicado hasta</span>
            <input id="catalog-published-to" name="to" type="date" defaultValue={parsed.filters.publishedTo ?? ""} />
          </label>
          <label className="form-field" htmlFor="catalog-sort">
            <span>Ordenar</span>
            <select defaultValue={parsed.filters.sort} id="catalog-sort" name="sort">
              <option value="newest">Más recientes</option>
              <option value="price_asc">Precio: menor a mayor</option>
              <option value="price_desc">Precio: mayor a menor</option>
            </select>
          </label>
          <label className="catalog-verified-filter" htmlFor="catalog-verified">
            <input checked={parsed.filters.verifiedOnly} id="catalog-verified" name="verified" type="checkbox" value="1" />
            <span>Vendedores con identidad verificada</span>
          </label>
        </div>
        <div className="catalog-filters__actions">
          <button className="button button--primary" type="submit">Aplicar filtros</button>
          <Link className="button button--secondary" href="/publicaciones">Limpiar filtros</Link>
        </div>
      </form>

      {parsed.invalid ? <p className="field-error" role="alert">Algunos filtros no son válidos. Se muestran los valores predeterminados.</p> : null}
      {favoriteStatus === "added" ? <p className="form-feedback form-feedback--success" role="status">El artículo se agregó a tus favoritos.</p> : null}
      {favoriteStatus === "removed" ? <p className="form-feedback form-feedback--success" role="status">El artículo se quitó de tus favoritos.</p> : null}
      {favoriteStatus === "unavailable" ? <p className="field-error" role="alert">No se pudo guardar. El artículo dejó de estar disponible o pertenece a tu cuenta.</p> : null}
      {favoriteStatus === "error" ? <p className="field-error" role="alert">No se pudo actualizar tus favoritos. Inténtalo de nuevo.</p> : null}

      <NearbySearch filters={parsed.filters} key={currentPage} returnTo={currentPage} />

      <section aria-labelledby="catalog-results-title" className="catalog-results">
        <div className="catalog-results__heading">
          <div>
            <h2 id="catalog-results-title">Artículos disponibles</h2>
            <p>{result.totalCount === 1 ? "1 artículo" : `${result.totalCount} artículos`} publicados</p>
          </div>
          {result.totalCount > 0 && !outOfRange ? <p>Mostrando {((parsed.filters.page - 1) * result.pageSize) + 1}–{Math.min(parsed.filters.page * result.pageSize, result.totalCount)}</p> : null}
        </div>

        {result.listings.length ? (
          <div className="marketplace-grid">
            {result.listings.map((listing) => (
              <MarketplaceListingCard
                isAuthenticated={Boolean(identity)}
                isFavorite={favoriteIds.has(listing.id)}
                isOwnListing={identity?.profile.username === listing.seller_username}
                key={listing.id}
                listing={listing}
                returnTo={currentPage}
              />
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <h3>{outOfRange ? "Esta página ya no tiene artículos." : "No encontramos artículos con esos filtros."}</h3>
            <p>Prueba con otra palabra o ajusta los filtros. El catálogo no incluye publicaciones de ejemplo.</p>
            <Link className="button button--secondary" href={outOfRange ? pageHref(parsed.filters, pageCount) : "/publicaciones"}>
              {outOfRange ? "Ver la última página disponible" : "Ver todos los artículos"}
            </Link>
          </div>
        )}

        {pageCount > 1 && !outOfRange ? (
          <nav aria-label="Paginación del catálogo" className="catalog-pagination">
            {parsed.filters.page > 1 ? <Link className="button button--secondary" href={pageHref(parsed.filters, parsed.filters.page - 1)}>← Anterior</Link> : <span aria-hidden="true" />}
            <span>Página {parsed.filters.page} de {pageCount}</span>
            {parsed.filters.page < pageCount ? <Link className="button button--secondary" href={pageHref(parsed.filters, parsed.filters.page + 1)}>Siguiente →</Link> : <span aria-hidden="true" />}
          </nav>
        ) : null}
      </section>
    </main>
  );
}
