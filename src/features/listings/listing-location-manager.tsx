"use client";

import { useActionState, useState } from "react";
import { initialAuthActionState } from "@/features/auth/action-state";
import {
  clearListingApproximateLocationAction,
  saveListingApproximateLocationAction,
} from "@/features/listings/location-actions";
import { roundCoordinatesForSharing, type ApproximateCoordinates } from "@/features/search/geolocation";
import { ApproximateLocationMap } from "@/features/listings/approximate-location-map";

export function ListingLocationManager({
  listingId,
  initialLocation,
}: {
  listingId: string;
  initialLocation: ApproximateCoordinates | null;
}) {
  const [coordinates, setCoordinates] = useState<ApproximateCoordinates | null>(initialLocation);
  const [locationMessage, setLocationMessage] = useState("");
  const [saveState, saveAction, saving] = useActionState(saveListingApproximateLocationAction, initialAuthActionState);
  const [clearState, clearAction, clearing] = useActionState(clearListingApproximateLocationAction, initialAuthActionState);

  function captureApproximateLocation() {
    if (!navigator.geolocation) {
      setLocationMessage("Este navegador no permite solicitar ubicación.");
      return;
    }

    setLocationMessage("Tu navegador solicitará permiso. La coordenada se redondeará antes de enviarse.");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        try {
          setCoordinates(roundCoordinatesForSharing(coords.latitude, coords.longitude));
          setLocationMessage("Zona lista: aproximadamente 1 km de precisión. Aún no se ha guardado.");
        } catch {
          setCoordinates(null);
          setLocationMessage("No pudimos usar esa ubicación. Inténtalo de nuevo.");
        }
      },
      (error) => {
        setLocationMessage(error.code === error.PERMISSION_DENIED
          ? "No se autorizó la ubicación. Puedes dejar este campo vacío."
          : "No pudimos obtener la ubicación. Puedes intentarlo de nuevo.");
      },
      { enableHighAccuracy: false, maximumAge: 60_000, timeout: 12_000 },
    );
  }

  const hasSavedLocation = Boolean(initialLocation
    && coordinates?.latitude === initialLocation.latitude
    && coordinates?.longitude === initialLocation.longitude);

  return (
    <section aria-labelledby="listing-location-title" className="listing-manager__section listing-location-manager">
      <h2 id="listing-location-title">Zona aproximada para búsqueda por distancia</h2>
      <p>Marca una zona en el mapa o usa tu ubicación. Paradise guarda coordenadas redondeadas a unos 1 km y nunca publica una dirección exacta.</p>

      {hasSavedLocation ? <p className="form-feedback form-feedback--success">Esta publicación tiene una zona aproximada guardada.</p> : <p className="field-hint">{coordinates ? "El punto nuevo se guardará al pulsar el botón." : "Aún no hay una zona aproximada guardada para esta publicación."}</p>}

      <ApproximateLocationMap
        coordinates={coordinates}
        interactive
        label="Mapa para elegir la zona aproximada de la publicación"
        onCoordinatesChange={(point) => {
          setCoordinates(point);
          setLocationMessage(`Zona seleccionada: ${point.latitude.toFixed(2)}, ${point.longitude.toFixed(2)}.`);
        }}
      />
      <button className="button button--secondary" onClick={captureApproximateLocation} type="button">
        Usar mi ubicación
      </button>
      {locationMessage ? <p aria-live="polite" className="field-hint" role="status">{locationMessage}</p> : null}

      <form action={saveAction} className="listing-location-manager__save">
        <input name="listingId" type="hidden" value={listingId} />
        <input name="latitude" type="hidden" value={coordinates?.latitude ?? ""} />
        <input name="longitude" type="hidden" value={coordinates?.longitude ?? ""} />
        <button className="button button--primary" disabled={!coordinates || saving} type="submit">
          {saving ? "Guardando…" : "Guardar zona aproximada"}
        </button>
      </form>
      {saveState.status ? <p aria-live="polite" className={saveState.status === "error" ? "field-error" : "form-feedback form-feedback--success"} role={saveState.status === "error" ? "alert" : "status"}>{saveState.message}</p> : null}

      {coordinates ? (
        <form action={clearAction} className="listing-location-manager__clear">
          <input name="listingId" type="hidden" value={listingId} />
          <button className="button button--secondary" disabled={clearing} type="submit">{clearing ? "Quitando…" : "Quitar zona aproximada"}</button>
        </form>
      ) : null}
      {clearState.status ? <p aria-live="polite" className={clearState.status === "error" ? "field-error" : "form-feedback form-feedback--success"} role={clearState.status === "error" ? "alert" : "status"}>{clearState.message}</p> : null}
    </section>
  );
}
