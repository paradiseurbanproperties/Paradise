"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export function MfaEnrollment() {
  const router = useRouter();
  const [factorId, setFactorId] = useState("");
  const [qrCode, setQrCode] = useState("");
  const [secret, setSecret] = useState("");
  const [code, setCode] = useState("");
  const [active, setActive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function startEnrollment() {
    setBusy(true);
    setError("");
    try {
      const supabase = createSupabaseBrowserClient();
      const { data, error: enrollError } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "Paradise autenticador",
      });
      if (enrollError || !data?.totp) throw new Error("enrollment_failed");
      setFactorId(data.id);
      setQrCode(data.totp.qr_code);
      setSecret(data.totp.secret);
    } catch {
      setError("No pudimos iniciar el segundo factor. Inténtalo de nuevo.");
    } finally {
      setBusy(false);
    }
  }

  async function verifyEnrollment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!factorId || !/^\d{6,8}$/.test(code.trim())) {
      setError("Escribe el código vigente de tu app autenticadora.");
      return;
    }

    setBusy(true);
    setError("");
    try {
      const supabase = createSupabaseBrowserClient();
      const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({ factorId });
      if (challengeError) throw new Error("challenge_failed");
      const { error: verifyError } = await supabase.auth.mfa.verify({
        factorId,
        challengeId: challenge.id,
        code: code.trim(),
      });
      if (verifyError) throw new Error("verify_failed");
      await supabase.auth.refreshSession();
      setActive(true);
      setQrCode("");
      setSecret("");
      setCode("");
      router.refresh();
    } catch {
      setError("No se pudo verificar el código. Revisa la hora de tu dispositivo e inténtalo otra vez.");
    } finally {
      setBusy(false);
    }
  }

  if (active) return <p className="status-pill" role="status">Segundo factor configurado y verificado.</p>;

  return (
    <div className="mfa-panel">
      {qrCode ? (
        <>
          <p>Escanea este código QR con una aplicación autenticadora. Guarda el secreto en un lugar seguro; no lo compartas.</p>
          {/* Supabase devuelve el QR como SVG de datos para esta sesión. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="mfa-qr" src={qrCode} alt="Código QR de configuración de autenticación de dos factores" />
          <p className="field-hint">Si no puedes escanearlo, introduce este secreto manualmente:</p>
          <code className="mfa-secret">{secret}</code>
          <form className="auth-form" onSubmit={verifyEnrollment}>
            <label className="form-field" htmlFor="mfa-enrollment-code">
              <span>Código de la app autenticadora</span>
              <input autoComplete="one-time-code" id="mfa-enrollment-code" inputMode="numeric" maxLength={8} minLength={6} onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))} pattern="[0-9]{6,8}" required value={code} />
            </label>
            {error && <p className="field-error" role="alert">{error}</p>}
            <button className="button button--primary" disabled={busy} type="submit">{busy ? "Verificando…" : "Verificar y activar"}</button>
          </form>
        </>
      ) : (
        <>
          <p className="auth-card__intro">Configura una app TOTP. Se pedirá el código adicional al iniciar sesión antes de abrir herramientas administrativas.</p>
          {error && <p className="field-error" role="alert">{error}</p>}
          <button className="button button--secondary" disabled={busy} onClick={startEnrollment} type="button">
            {busy ? "Preparando…" : "Configurar autenticador"}
          </button>
        </>
      )}
    </div>
  );
}

export function MfaChallengeForm({ nextPath }: { nextPath: string }) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!/^\d{6,8}$/.test(code.trim())) {
      setError("Escribe el código vigente de tu app autenticadora.");
      return;
    }

    setBusy(true);
    setError("");
    try {
      const supabase = createSupabaseBrowserClient();
      const { data: factors, error: factorsError } = await supabase.auth.mfa.listFactors();
      const factor = factors?.totp.find((item) => item.status === "verified");
      if (factorsError || !factor) throw new Error("factor_missing");
      const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({ factorId: factor.id });
      if (challengeError) throw new Error("challenge_failed");
      const { error: verifyError } = await supabase.auth.mfa.verify({
        factorId: factor.id,
        challengeId: challenge.id,
        code: code.trim(),
      });
      if (verifyError) throw new Error("verify_failed");
      await supabase.auth.refreshSession();
      router.replace(nextPath);
      router.refresh();
    } catch {
      setError("No se pudo verificar el código. Inténtalo de nuevo o revisa Seguridad de la cuenta.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="auth-form" onSubmit={verify}>
      <label className="form-field" htmlFor="mfa-login-code">
        <span>Código de la app autenticadora</span>
        <input autoComplete="one-time-code" id="mfa-login-code" inputMode="numeric" maxLength={8} minLength={6} onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))} pattern="[0-9]{6,8}" required value={code} />
      </label>
      {error && <p className="field-error" role="alert">{error}</p>}
      <button className="button button--primary button--large" disabled={busy} type="submit">{busy ? "Verificando…" : "Continuar"}</button>
    </form>
  );
}
