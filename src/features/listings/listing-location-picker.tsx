"use client";

import { useState } from "react";
import { ApproximateLocationMap } from "@/features/listings/approximate-location-map";
import { roundCoordinatesForSharing, type ApproximateCoordinates } from "@/features/search/geolocation";

export function ListingLocationPicker({ initialLocation = null }: { initialLocation?: ApproximateCoordinates | null }) {
  const [coordinates, setCoordinates] = useState<ApproximateCoordinates | null>(initialLocation);
  const [message, setMessage] = useState("");

  function setLocation(point: ApproximateCoordinates) {
    setCoordinates(point);
    setMessage(`Zona seleccionada: ${point.latitude.toFixed(2)}, ${point.longitude.toFixed(2)}. Se guardará redondeada a una zona de aproximadamente 1 km.`);
  }

  function useCurrentLocation() {
    if (!navigator.geolocation) {
      setMessage("Este navegador no permite solicitar ubicación. También puedes hacer clic en el mapa.");
      return;
    }
    setMessage("Tu navegador solicitará permiso para obtener una zona aproximada.");
    navigator.geolocation.getCurrentPosition(
      ({ coords: position }) => {
        try {
          setLocation(roundCoordinatesForSharing(position.latitude, position.longitude));
        } catch {
          setMessage("No pudimos usar esa ubicación. Elige una zona desde el mapa.");
        }
      },
      (error) => setMessage(error.code === error.PERMISSION_DENIED
        ? "No se autorizó la ubicación. Puedes elegir el punto directamente en el mapa."
        : "No pudimos obtener tu ubicación. Puedes elegir el punto directamente en el mapa."),
      { enableHighAccuracy: false, maximumAge: 60_000, timeout: 12_000 },
    );
  }

  return (
    <fieldset className="listing-location-picker">
      <legend>Ubicación aproximada <span className="field-hint">(opcional)</span></legend>
      <p>Haz clic en el mapa o usa tu ubicación. Solo guardamos una zona redondeada a unos 1 km; tu dirección exacta no se publica.</p>
      <div className="listing-location-picker__actions">
        <button className="button button--secondary" onClick={useCurrentLocation} type="button">Usar mi ubicación</button>
        {coordinates ? <button className="button button--secondary" onClick={() => { setCoordinates(null); setMessage("Se quitará la ubicación aproximada al guardar."); }} type="button">Quitar punto</button> : null}
      </div>
      <ApproximateLocationMap coordinates={coordinates} interactive label="Mapa para elegir la zona aproximada de la publicación" onCoordinatesChange={setLocation} />
      <input name="approximateLatitude" type="hidden" value={coordinates?.latitude ?? ""} />
      <input name="approximateLongitude" type="hidden" value={coordinates?.longitude ?? ""} />
      <p aria-live="polite" className="field-hint listing-location-picker__status" role="status">
        {message || (coordinates ? "Zona aproximada seleccionada." : "No hay una zona seleccionada; la publicación no mostrará un mapa.")}
      </p>
      <p className="listing-location-picker__attribution">Mapa de OpenFreeMap con datos de OpenStreetMap y OpenMapTiles.</p>
    </fieldset>
  );
}
