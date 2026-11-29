"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

export function DemoUploadForm({ disabled = false }: { disabled?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled) return;
    const form = event.currentTarget;
    const file = new FormData(form).get("document");
    if (!(file instanceof File)) {
      setIsError(true);
      setMessage("Selecciona el archivo ficticio descargable.");
      return;
    }

    setBusy(true);
    setMessage("");
    setIsError(false);
    try {
      const response = await fetch("/api/verificaciones/documento", {
        method: "POST",
        body: new FormData(form),
        credentials: "same-origin",
        cache: "no-store",
      });
      const result = await response.json() as { message?: string };
      setMessage(result.message ?? "No se pudo enviar el archivo.");
      setIsError(!response.ok);
      if (response.ok) {
        form.reset();
        router.refresh();
      }
    } catch {
      setIsError(true);
      setMessage("La verificación local no está disponible.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="auth-form verification-form" onSubmit={submit}>
      <label className="form-field" htmlFor="verification-document">
        <span>Archivo de demostración</span>
        <input accept="image/png" id="verification-document" name="document" required type="file" />
        <span className="field-hint">PNG, máximo 4 MiB. El servidor solo acepta el archivo de ejemplo exacto que ofrece esta página.</span>
      </label>
      {message && <p className={isError ? "field-error" : "form-feedback form-feedback--success"} role={isError ? "alert" : "status"}>{message}</p>}
      <button className="button button--primary" disabled={busy || disabled} type="submit">
        {busy ? "Enviando…" : "Enviar demostración"}
      </button>
    </form>
  );
}
