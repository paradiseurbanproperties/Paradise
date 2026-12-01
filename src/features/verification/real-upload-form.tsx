"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

export function RealIdentityUploadForm({ disabled = false }: { disabled?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled) return;
    const form = event.currentTarget;
    setBusy(true);
    setMessage("");
    setIsError(false);
    try {
      const response = await fetch("/api/verificaciones/identidad", {
        method: "POST",
        body: new FormData(form),
        credentials: "same-origin",
        cache: "no-store",
      });
      const result = await response.json() as { message?: string };
      setMessage(result.message ?? "No se pudo enviar la solicitud.");
      setIsError(!response.ok);
      if (response.ok) {
        form.reset();
        router.refresh();
      }
    } catch {
      setIsError(true);
      setMessage("La verificación no está disponible en este momento.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="auth-form verification-form" onSubmit={submit}>
      <label className="form-field" htmlFor="identity-full-name">
        <span>Nombre completo como aparece en tu identificación</span>
        <input autoComplete="name" id="identity-full-name" maxLength={120} name="fullName" required />
      </label>
      <label className="form-field" htmlFor="identity-date-of-birth">
        <span>Fecha de nacimiento</span>
        <input autoComplete="bday" id="identity-date-of-birth" name="dateOfBirth" required type="date" />
      </label>
      <label className="form-field" htmlFor="identity-residential-address">
        <span>Domicilio completo</span>
        <textarea autoComplete="street-address" id="identity-residential-address" maxLength={300} name="residentialAddress" required rows={3} />
      </label>
      <label className="form-field" htmlFor="identity-real-document">
        <span>Imagen de tu documento de identidad</span>
        <input accept="image/jpeg,image/png,image/webp" id="identity-real-document" name="document" required type="file" />
        <span className="field-hint">JPG, PNG o WebP, máximo 4 MiB. No envíes archivos PDF.</span>
      </label>
      <label className="form-field verification-consent">
        <input name="consent" required type="checkbox" value="yes" />
        <span>Confirmo que estos datos son míos y autorizo electrónicamente su uso para revisar mi identidad. Entiendo que su eliminación se programa al cumplirse 24 horas de la decisión y que la limpieza automática corre cada hora. He leído el <a href="/privacidad" target="_blank" rel="noreferrer">aviso de privacidad</a>.</span>
      </label>
      {message && <p className={isError ? "field-error" : "form-feedback form-feedback--success"} role={isError ? "alert" : "status"}>{message}</p>}
      <button className="button button--primary" disabled={busy || disabled} type="submit">
        {busy ? "Enviando…" : "Enviar para revisión"}
      </button>
    </form>
  );
}
