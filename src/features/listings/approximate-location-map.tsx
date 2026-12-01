"use client";

import { useEffect, useRef, useState } from "react";
import type { Map as MapLibreMap, Marker as MapLibreMarker } from "maplibre-gl";
import { roundCoordinatesForSharing, type ApproximateCoordinates } from "@/features/search/geolocation";

const referenceCenter: ApproximateCoordinates = { latitude: 19.43, longitude: -99.13 };
const mapStyles = {
  light: "https://tiles.openfreemap.org/styles/positron",
  dark: "https://tiles.openfreemap.org/styles/dark",
} as const;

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
  const [theme, setTheme] = useState<"dark" | "light">("light");

  useEffect(() => {
    coordinatesRef.current = coordinates;
    onChangeRef.current = onCoordinatesChange;
  }, [coordinates, onCoordinatesChange]);

  useEffect(() => {
    const root = document.documentElement;
    const syncTheme = () => setTheme(root.dataset.theme === "dark" ? "dark" : "light");
    syncTheme();
    const observer = new MutationObserver(syncTheme);
    observer.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let cancelled = false;
    let map: MapLibreMap | null = null;
    let marker: MapLibreMarker | null = null;

    void import("maplibre-gl").then(({ Map, Marker, NavigationControl }) => {
      if (cancelled || !containerRef.current) return;
      delete container.dataset.mapError;
      const current = coordinatesRef.current;
      map = new Map({
        container,
        style: mapStyles[theme],
        center: current ? [current.longitude, current.latitude] : [referenceCenter.longitude, referenceCenter.latitude],
        zoom: current ? 13 : 10,
        attributionControl: { compact: true },
        dragRotate: false,
        pitchWithRotate: false,
      });
      map.addControl(new NavigationControl({ showCompass: false, visualizePitch: false }), "top-right");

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
        containerRef.current.dataset.mapError = "true";
      }
    });

    return () => {
      cancelled = true;
      marker?.remove();
      map?.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, [interactive, theme]);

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

  return <div aria-label={label} className={`approximate-location-map${interactive ? " approximate-location-map--interactive" : ""}`} ref={containerRef} role="region" />;
}
