"use client";

import { useEffect, useRef, useState } from "react";
import type { Map as MapLibreMap, Marker as MapLibreMarker } from "maplibre-gl";
import { roundCoordinatesForSharing, type ApproximateCoordinates } from "@/features/search/geolocation";

const referenceCenter: ApproximateCoordinates = { latitude: 19.43, longitude: -99.13 };
const mapStyle = "https://tiles.openfreemap.org/styles/positron";

export function ApproximateLocationMap({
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
    if (!interactive) return;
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
