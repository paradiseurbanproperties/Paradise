"use client";

/* eslint-disable @next/next/no-img-element -- Keep short-lived private Storage URLs out of the Next image optimizer. */

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { MAX_LISTING_IMAGE_INPUT_BYTES } from "@/features/listings/image-constants";

type ListingImage = {
  id: string;
  altText: string;
  position: number;
  width: number;
  height: number;
  signedUrl: string | null;
};

type ApiMessage = { message?: string };

export function ListingImageManager({
  listingId,
  images,
  editable,
  imageLimit,
}: {
  listingId: string;
  images: ListingImage[];
  editable: boolean;
  imageLimit: number | null;
}) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [working, setWorking] = useState(false);
  const [feedback, setFeedback] = useState("");
  const canAddImage = imageLimit !== null && images.length < imageLimit;

  async function uploadPhoto(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback("");
    const form = event.currentTarget;
    const formData = new FormData(form);
    const file = formData.get("image");
    if (!(file instanceof File) || file.size < 1 || file.size > MAX_LISTING_IMAGE_INPUT_BYTES) {
      setFeedback("Elige una foto válida de hasta 4 MiB.");
      return;
    }

    setWorking(true);
    try {
      const result = await fetch(`/api/cuenta/publicaciones/${listingId}/imagenes`, {
        method: "POST",
        body: formData,
        credentials: "same-origin",
      });
      const payload = await result.json() as ApiMessage;
      setFeedback(payload.message ?? "No se pudo guardar la foto.");
      if (result.ok) {
        formRef.current?.reset();
        router.refresh();
      }
    } catch {
      setFeedback("No se pudo conectar para guardar la foto.");
    } finally {
      setWorking(false);
    }
  }

  async function updateOrder(imageIds: string[]) {
    setWorking(true);
    setFeedback("");
    try {
      const result = await fetch(`/api/cuenta/publicaciones/${listingId}/imagenes`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageIds }),
        credentials: "same-origin",
      });
      const payload = await result.json() as ApiMessage;
      setFeedback(payload.message ?? "No se pudo guardar el orden.");
      if (result.ok) router.refresh();
    } catch {
      setFeedback("No se pudo conectar para guardar el orden.");
    } finally {
      setWorking(false);
    }
  }

  async function deletePhoto(imageId: string) {
    setWorking(true);
    setFeedback("");
    try {
      const result = await fetch(`/api/cuenta/publicaciones/${listingId}/imagenes`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageId }),
        credentials: "same-origin",
      });
      const payload = await result.json() as ApiMessage;
      setFeedback(payload.message ?? "No se pudo eliminar la foto.");
      if (result.ok) router.refresh();
    } catch {
      setFeedback("No se pudo conectar para eliminar la foto.");
    } finally {
      setWorking(false);
    }
  }

  return (
    <section aria-labelledby="listing-images-title" className="listing-image-manager">
      <h2 id="listing-images-title">Fotografías del artículo</h2>
      {imageLimit === null ? (
        <p className="field-error" role="alert">No pudimos consultar el límite de fotos. La carga está deshabilitada hasta confirmar la configuración.</p>
      ) : (
        <p className="field-hint">{images.length > imageLimit ? `Esta publicación ya tiene ${images.length} fotos y el límite actual es ${imageLimit}. Elimina fotos antes de añadir otras.` : `Hasta ${imageLimit} fotos. Cada archivo se valida y se convierte a WebP al guardarse.`}</p>
      )}
      {editable ? (
        <form className="listing-image-upload" onSubmit={uploadPhoto} ref={formRef}>
          <label className="form-field" htmlFor="listingImage">
            <span>Selecciona una foto</span>
            <input accept="image/jpeg,image/png,image/webp" disabled={working || !canAddImage} id="listingImage" name="image" required type="file" />
          </label>
          <label className="form-field" htmlFor="listingImageAltText">
            <span>Texto alternativo <span className="field-hint">(opcional)</span></span>
            <input autoComplete="off" disabled={working || !canAddImage} id="listingImageAltText" maxLength={250} name="altText" type="text" />
          </label>
          <button className="button button--secondary" disabled={working || !canAddImage} type="submit">
            {working ? "Guardando…" : "Añadir foto"}
          </button>
        </form>
      ) : (
        <p className="field-hint">Las fotos quedan en modo de solo lectura mientras la publicación está en revisión o activa.</p>
      )}

      {images.length ? (
        <ol className="listing-image-list">
          {images.map((image, index) => (
            <li className="listing-image-item" key={image.id}>
              <div className="listing-image-item__preview">
                {image.signedUrl ? (
                  <img alt={image.altText || `Foto ${index + 1} del artículo`} height={image.height} src={image.signedUrl} width={image.width} />
                ) : <span className="field-hint">Vista previa no disponible</span>}
              </div>
              <div className="listing-image-item__details">
                <span>Foto {index + 1} de {images.length}</span>
                <p>{image.altText || "Sin texto alternativo"}</p>
                {editable ? (
                  <div className="listing-image-item__actions">
                    <button aria-label={`Mover foto ${index + 1} arriba`} className="button button--secondary button--small" disabled={working || index === 0} onClick={() => {
                      const next = [...images];
                      [next[index - 1], next[index]] = [next[index], next[index - 1]];
                      void updateOrder(next.map(({ id }) => id));
                    }} type="button">Subir</button>
                    <button aria-label={`Mover foto ${index + 1} abajo`} className="button button--secondary button--small" disabled={working || index === images.length - 1} onClick={() => {
                      const next = [...images];
                      [next[index], next[index + 1]] = [next[index + 1], next[index]];
                      void updateOrder(next.map(({ id }) => id));
                    }} type="button">Bajar</button>
                    <button aria-label={`Eliminar foto ${index + 1}`} className="button button--secondary button--small" disabled={working} onClick={() => void deletePhoto(image.id)} type="button">Eliminar</button>
                  </div>
                ) : null}
              </div>
            </li>
          ))}
        </ol>
      ) : <p className="empty-state">Aún no has añadido fotografías.</p>}
      <p aria-live="polite" className="field-hint" role="status">{feedback}</p>
    </section>
  );
}
