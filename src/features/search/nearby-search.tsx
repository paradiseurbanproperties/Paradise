"use client";

import { useRef, useState, useTransition } from "react";
import { MarketplaceListingCard } from "@/features/search/marketplace-listing-card";
import { searchNearbyAction, type NearbySearchActionResult } from "@/features/search/actions";
import { roundCoordinatesForSharing, type ApproximateCoordinates } from "@/features/search/geolocation";
import { marketplaceFiltersToSearchParams, type MarketplaceFilters } from "@/features/search/schemas";

type NearbyResult = Extract<NearbySearchActionResult, { status: "success" }>;
type RadiusKm = 1 | 5 | 10 | 25 | 50;

export function NearbySearch({ filters, returnTo }: { filters: MarketplaceFilters; returnTo: string }) {
  const coordinates = useRef<ApproximateCoordinates | null>(null);
  const [radiusKm, setRadiusKm] = useState<RadiusKm>(10);
  const [resultRadiusKm, setResultRadiusKm] = useState<RadiusKm | null>(null);
  const [result, setResult] = useState<NearbyResult | null>(null);
  const [message, setMessage] = useState("");
  const [isPending, startTransition] = useTransition();

  function searchAt(coarseCoordinates: ApproximateCoordinates, page: number) {
    coordinates.current = coarseCoordinates;
    setMessage("Buscando artículos en la zona aproximada…");
    startTransition(() => {
      void searchNearbyAction({
        latitude: coarseCoordinates.latitude,
        longitude: coarseCoordinates.longitude,
        radiusKm,
        filters: { ...marketplaceFiltersToSearchParams(filters), page: String(page) },
      }).then((response) => {
        if (response.status === "error") {
          setResult(null);
          setResultRadiusKm(null);
          setMessage(response.message);
          return;
        }
        setResult(response);
        setResultRadiusKm(radiusKm);
        setMessage("La ubicación aproximada se usa solo para esta sesión de búsqueda.");
      }).catch(() => {
        setResult(null);
        setResultRadiusKm(null);
        setMessage("No pudimos buscar artículos cercanos. Inténtalo de nuevo.");
      });
    });
  }

  function requestNearbySearch() {
    if (coordinates.current) {
      searchAt(coordinates.current, 1);
      return;
    }
    if (!navigator.geolocation) {
      setMessage("Este navegador no permite solicitar ubicación. Puedes filtrar por municipio o estado.");
      return;
    }

    setMessage("Tu navegador solicitará permiso. Paradise solo recibirá una zona aproximada.");
    navigator.geolocation.getCurrentPosition(
      ({ coords: position }) => {
        try {
          const approximate = roundCoordinatesForSharing(position.latitude, position.longitude);
          searchAt(approximate, 1);
        } catch {
          coordinates.current = null;
          setMessage("No pudimos usar esa ubicación. Conservamos los filtros por municipio y estado.");
        }
      },
      (error) => {
        coordinates.current = null;
        setMessage(error.code === error.PERMISSION_DENIED
          ? "No se autorizó la ubicación. Puedes seguir filtrando por municipio o estado."
          : "No pudimos obtener la ubicación. Puedes seguir filtrando por municipio o estado.");
      },
      { enableHighAccuracy: false, maximumAge: 60_000, timeout: 12_000 },
    );
  }

  function clearNearbySearch() {
    coordinates.current = null;
    setResult(null);
    setResultRadiusKm(null);
    setMessage("Se quitó la ubicación aproximada de esta búsqueda.");
  }

  return (
    <section aria-labelledby="nearby-search-title" className="nearby-search">
      <div className="nearby-search__intro">
        <div>
          <p className="eyebrow">Descubrimiento local</p>
          <h2 id="nearby-search-title">Encuentra artículos cerca de ti.</h2>
          <p>Solo al pulsar el botón tu navegador pedirá permiso. La ubicación se redondea a una zona de aproximadamente 1 km, no aparece en la URL y se mantiene únicamente en memoria mientras esta página esté abierta.</p>
        </div>
        <div className="nearby-search__controls">
          <label className="form-field" htmlFor="nearby-radius">
            <span>Distancia máxima</span>
            <select id="nearby-radius" onChange={(event) => setRadiusKm(Number(event.target.value) as RadiusKm)} value={radiusKm}>
              {[1, 5, 10, 25, 50].map((radius) => <option key={radius} value={radius}>{radius} km</option>)}
            </select>
          </label>
          <button className="button button--primary" disabled={isPending} onClick={requestNearbySearch} type="button">
            {isPending ? "Buscando…" : result ? "Actualizar artículos cercanos" : "Buscar con mi zona aproximada"}
          </button>
          {result ? <button className="button button--secondary" disabled={isPending} onClick={clearNearbySearch} type="button">Quitar ubicación</button> : null}
        </div>
      </div>

      {message ? <p aria-live="polite" className="field-hint" role="status">{message}</p> : null}

      {result ? (
        <div className="nearby-search__results">
          <div className="catalog-results__heading">
            <div>
              <h3>Artículos en un radio de {resultRadiusKm ?? radiusKm} km</h3>
              <p>{result.totalCount === 1 ? "1 artículo" : `${result.totalCount} artículos`} con ubicación aproximada disponible</p>
            </div>
            {result.totalCount > 0 ? <p>Mostrando {((result.page - 1) * result.pageSize) + 1}–{Math.min(result.page * result.pageSize, result.totalCount)}</p> : null}
          </div>

          {result.listings.length ? (
            <div className="marketplace-grid">
              {result.listings.map((listing) => (
                <MarketplaceListingCard
                  distanceKm={listing.distanceKm}
                  isAuthenticated={result.isAuthenticated}
                  isFavorite={result.favoriteIds.includes(listing.id)}
                  isOwnListing={result.ownListingIds.includes(listing.id)}
                  key={listing.id}
                  listing={listing}
                  returnTo={returnTo}
                />
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <h4>No encontramos artículos con ubicación aproximada en ese radio.</h4>
              <p>Prueba una distancia mayor o conserva la búsqueda por municipio y estado. No mostramos ubicaciones exactas.</p>
            </div>
          )}

          {result.totalCount > result.pageSize ? (
            <nav aria-label="Paginación de artículos cercanos" className="catalog-pagination">
              <button
                className="button button--secondary"
                disabled={isPending || result.page <= 1}
                onClick={() => coordinates.current && searchAt(coordinates.current, result.page - 1)}
                type="button"
              >
                ← Anterior
              </button>
              <span>Página {result.page} de {Math.ceil(result.totalCount / result.pageSize)}</span>
              <button
                className="button button--secondary"
                disabled={isPending || result.page * result.pageSize >= result.totalCount}
                onClick={() => coordinates.current && searchAt(coordinates.current, result.page + 1)}
                type="button"
              >
                Siguiente →
              </button>
            </nav>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
