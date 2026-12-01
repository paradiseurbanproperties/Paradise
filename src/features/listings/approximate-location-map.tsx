"use client";

import { useEffect, useRef, useState } from "react";
import type { Map as MapLibreMap, Marker as MapLibreMarker } from "maplibre-gl";
import { roundCoordinatesForSharing, type ApproximateCoordinates } from "@/features/search/geolocation";

const referenceCenter: ApproximateCoordinates = { latitude: 19.43, longitude: -99.13 };
const mapStyle = "https://tiles.openfreemap.org/styles/positron";

type ApproximateLocationMapProps = {
  coordinates: ApproximateCoordinates | null;
  interactive?: boolean;
  onCoordinatesChange?: (coordinates: ApproximateCoordinates) => void;
  label: string;
};

export function ApproximateLocationMap(props: ApproximateLocationMapProps) {
  if (!props.interactive) {
    return <StaticApproximateLocationMap coordinates={props.coordinates} label={props.label} />;
  }

  return (
    <InteractiveApproximateLocationMap
      coordinates={props.coordinates}
      interactive
      label={props.label}
      onCoordinatesChange={props.onCoordinatesChange}
    />
  );
}

function StaticApproximateLocationMap({ coordinates, label }: Pick<ApproximateLocationMapProps, "coordinates" | "label">) {
  const [zoom, setZoom] = useState(11);
  const point = coordinates ?? referenceCenter;
  const tiles = getRasterTiles(point, zoom);

  return (
    <div aria-label={label} className="approximate-location-map approximate-location-map--static" role="region">
      <div aria-hidden="true" className="approximate-location-map__tile-layer">
        {tiles.map((tile) => (
          // Render tiles directly so the browser honors OpenStreetMap's tile cache headers.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            alt=""
            className="approximate-location-map__tile"
            decoding="async"
            draggable={false}
            height="256"
            key={tile.key}
            loading="lazy"
            src={tile.url}
            style={{ left: `calc(50% + ${tile.left}px)`, top: `calc(50% + ${tile.top}px)` }}
            width="256"
          />
        ))}
      </div>
      <span aria-hidden="true" className="approximate-location-map__marker" />
      <div aria-label="Controles del mapa" className="approximate-location-map__controls">
        <button aria-label="Acercar mapa" disabled={zoom >= 16} onClick={() => setZoom((current) => Math.min(current + 1, 16))} type="button">+</button>
        <button aria-label="Alejar mapa" disabled={zoom <= 5} onClick={() => setZoom((current) => Math.max(current - 1, 5))} type="button">−</button>
      </div>
      <a className="approximate-location-map__attribution" href="https://www.openstreetmap.org/copyright" rel="noreferrer" target="_blank">© OpenStreetMap contributors</a>
    </div>
  );
}

function getRasterTiles({ latitude, longitude }: ApproximateCoordinates, zoom: number) {
  const tileCount = 2 ** zoom;
  const boundedLatitude = Math.max(Math.min(latitude, 85.051129), -85.051129);
  const latitudeRadians = boundedLatitude * Math.PI / 180;
  const worldX = (longitude + 180) / 360 * tileCount;
  const worldY = (1 - Math.log(Math.tan(latitudeRadians) + 1 / Math.cos(latitudeRadians)) / Math.PI) / 2 * tileCount;
  const tileX = Math.floor(worldX);
  const tileY = Math.floor(worldY);
  const offsetX = (worldX - tileX) * 256;
  const offsetY = (worldY - tileY) * 256;

  return Array.from({ length: 9 }, (_, index) => {
    const deltaX = index % 3 - 1;
    const deltaY = Math.floor(index / 3) - 1;
    const x = ((tileX + deltaX) % tileCount + tileCount) % tileCount;
    const y = tileY + deltaY;
    if (y < 0 || y >= tileCount) return null;
    return {
      key: `${zoom}/${x}/${y}`,
      url: `https://tile.openstreetmap.org/${zoom}/${x}/${y}.png`,
      left: deltaX * 256 - offsetX,
      top: deltaY * 256 - offsetY,
    };
  }).filter((tile) => tile !== null);
}

function InteractiveApproximateLocationMap({
  coordinates,
  interactive = false,
  onCoordinatesChange,
  label,
}: {
  coordinates: ApproximateCoordinates | null;
  interactive?: boolean;
  onCoordinatesChange?: (coordinates: ApproximateCoordinates) => void;
  label: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markerRef = useRef<MapLibreMarker | null>(null);
  const coordinatesRef = useRef(coordinates);
  const onChangeRef = useRef(onCoordinatesChange);
  const [mapError, setMapError] = useState(false);

  useEffect(() => {
    coordinatesRef.current = coordinates;
    onChangeRef.current = onCoordinatesChange;
  }, [coordinates, onCoordinatesChange]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let cancelled = false;
    let map: MapLibreMap | null = null;
    let marker: MapLibreMarker | null = null;
    let resizeObserver: ResizeObserver | null = null;
    let visibilityObserver: IntersectionObserver | null = null;
    let styleLoadTimer: ReturnType<typeof setTimeout> | null = null;

    void import("maplibre-gl").then(({ Map, Marker, NavigationControl }) => {
      if (cancelled || !containerRef.current) return;
      const current = coordinatesRef.current;
      map = new Map({
        container,
        style: mapStyle,
        center: current ? [current.longitude, current.latitude] : [referenceCenter.longitude, referenceCenter.latitude],
        zoom: current ? 13 : 10,
        attributionControl: { compact: true },
        dragRotate: false,
        pitchWithRotate: false,
      });
      setMapError(false);
      map.once("style.load", () => {
        if (styleLoadTimer) clearTimeout(styleLoadTimer);
        setMapError(false);
      });
      // MapLibre emits errors for individual tiles too. Those should not cover
      // a map whose style loaded; only show the recovery state if initialization
      // never completed.
      styleLoadTimer = setTimeout(() => {
        if (map && !map.isStyleLoaded()) setMapError(true);
      }, 20_000);
      map.addControl(new NavigationControl({ showCompass: false, visualizePitch: false }), "top-right");
      resizeObserver = new ResizeObserver(() => {
        map?.resize();
        map?.triggerRepaint();
      });
      resizeObserver.observe(container);
      visibilityObserver = new IntersectionObserver((entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        requestAnimationFrame(() => {
          map?.resize();
          map?.triggerRepaint();
        });
      }, { rootMargin: "120px" });
      visibilityObserver.observe(container);

      const showMarker = (point: ApproximateCoordinates) => {
        const position: [number, number] = [point.longitude, point.latitude];
        if (!marker) {
          marker = new Marker({ color: "#18734b", draggable: interactive })
            .setLngLat(position)
            .addTo(map!);
          marker.on("dragend", () => {
            const moved = marker?.getLngLat();
            if (!moved) return;
            try {
              onChangeRef.current?.(roundCoordinatesForSharing(moved.lat, moved.lng));
            } catch {
              // The marker is already constrained to the map's valid world bounds.
            }
          });
          markerRef.current = marker;
        } else {
          marker.setLngLat(position);
        }
      };

      if (current) showMarker(current);
      if (interactive) {
        map.on("click", (event) => {
          try {
            const point = roundCoordinatesForSharing(event.lngLat.lat, event.lngLat.lng);
            showMarker(point);
            onChangeRef.current?.(point);
          } catch {
            // Ignore clicks outside valid geographic coordinates.
          }
        });
      }

      mapRef.current = map;
      markerRef.current = marker;
    }).catch(() => {
      if (!cancelled && containerRef.current) {
        setMapError(true);
      }
    });

    return () => {
      cancelled = true;
      if (styleLoadTimer) clearTimeout(styleLoadTimer);
      resizeObserver?.disconnect();
      visibilityObserver?.disconnect();
      marker?.remove();
      map?.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, [interactive]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const marker = markerRef.current;
    if (!coordinates) {
      marker?.remove();
      markerRef.current = null;
      return;
    }
    if (marker) marker.setLngLat([coordinates.longitude, coordinates.latitude]);
    else {
      void import("maplibre-gl").then(({ Marker }) => {
        if (!mapRef.current || markerRef.current || !coordinatesRef.current) return;
        markerRef.current = new Marker({ color: "#18734b", draggable: interactive })
          .setLngLat([coordinatesRef.current.longitude, coordinatesRef.current.latitude])
          .addTo(mapRef.current);
      });
    }
  }, [coordinates, interactive]);

  return (
    <div aria-label={label} className={`approximate-location-map${interactive ? " approximate-location-map--interactive" : ""}`} ref={containerRef} role="region">
      {mapError ? <p className="approximate-location-map__error" role="status">No se pudo iniciar el mapa. Recarga la página para volver a intentarlo.</p> : null}
    </div>
  );
}
