import Link from "next/link";
import { redirect } from "next/navigation";
import { platformTimeZone } from "@/config/locale";
import { DemoUploadForm } from "@/features/verification/demo-upload-form";
import { isIdentityDemoEnabled } from "@/features/verification/demo-file";
import { isRealIdentityVerificationEnabled } from "@/features/verification/real-mode";
import { RealIdentityUploadForm } from "@/features/verification/real-upload-form";
import { getCurrentIdentity } from "@/features/auth/dal";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata = { title: "Verificación de identidad" };

export default async function VerificationDemoPage() {
  if (isRealIdentityVerificationEnabled()) {
    const identity = await getCurrentIdentity();
    if (!identity) redirect("/iniciar-sesion?next=/cuenta/verificacion");
    const supabase = await createSupabaseServerClient();
    const [{ data: requests, error }, { data: { user } }] = await Promise.all([
      supabase.from("verification_requests").select("id, status, is_demo, created_at, reviewed_at")
        .eq("user_id", identity.userId).eq("is_demo", false).order("created_at", { ascending: false }).limit(3),
      supabase.auth.getUser(),
    ]);
    const latest = requests?.[0];
    const emailConfirmed = Boolean(user?.email_confirmed_at);
    const disableUpload = !emailConfirmed || latest?.status === "pending_review" || latest?.status === "approved";
    return (
      <section className="account-card" aria-labelledby="verification-title">
        <Link className="quiet-link" href="/cuenta">← Volver a mi cuenta</Link>
        <p className="eyebrow">Identidad y privacidad</p>
        <h1 id="verification-title">Verifica tu identidad.</h1>
        <div className="privacy-notice">
          <strong>Revisión privada por el equipo autorizado.</strong>
          <p>Tu nombre completo, fecha de nacimiento, domicilio y la imagen de tu documento estarán visibles solo para personal de verificación con MFA. No usamos OCR ni reconocimiento facial. La eliminación se programa al cumplirse 24 horas de la decisión administrativa; la limpieza automática corre cada hora y reintenta si falla. El estado y la auditoría mínima se conservan hasta 90 días.</p>
        </div>
        {!emailConfirmed && <p className="privacy-notice" role="status">Confirma tu correo antes de enviar la solicitud.</p>}
        {error && <p className="field-error" role="status">No se pudo consultar el estado de tu solicitud.</p>}
        {latest && (
          <div className="verification-history" aria-live="polite">
            <h2>Solicitud más reciente</h2>
            <p><strong>Estado:</strong> {latest.status.replaceAll("_", " ")}</p>
            <p><strong>Enviada:</strong> {new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short", timeZone: platformTimeZone }).format(new Date(latest.created_at))}</p>
            {latest.reviewed_at && <p><strong>Decisión:</strong> {new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short", timeZone: platformTimeZone }).format(new Date(latest.reviewed_at))}</p>}
          </div>
        )}
        <RealIdentityUploadForm disabled={disableUpload} />
        <p className="field-hint">La imagen se reescribe como JPEG para eliminar metadatos incrustados y se conserva en un bucket privado. Revisa el <Link href="/privacidad">aviso de privacidad</Link> antes de autorizar el envío.</p>
      </section>
    );
  }

  if (!isIdentityDemoEnabled()) {
    return (
      <section className="account-card" aria-labelledby="verification-title">
        <Link className="quiet-link" href="/cuenta">← Volver a mi cuenta</Link>
        <p className="eyebrow">Identidad y privacidad</p>
        <h1 id="verification-title">La demostración está desactivada.</h1>
        <p className="auth-card__intro">Este entorno no acepta archivos de identidad. La función de prueba solo está disponible cuando el servidor local la habilita explícitamente.</p>
      </section>
    );
  }

  const identity = await getCurrentIdentity();
  if (!identity) redirect("/iniciar-sesion?next=/cuenta/verificacion");

  const supabase = await createSupabaseServerClient();
  const { data: requests, error } = await supabase
    .from("verification_requests")
    .select("id, status, is_demo, created_at, reviewed_at")
    .eq("user_id", identity.userId)
    .order("created_at", { ascending: false })
    .limit(3);

  const latest = requests?.[0];
  const emailConfirmed = Boolean((await supabase.auth.getUser()).data.user?.email_confirmed_at);
  const disableUpload = !emailConfirmed || latest?.status === "pending_review" || latest?.status === "approved";

  return (
    <section className="account-card" aria-labelledby="verification-title">
      <Link className="quiet-link" href="/cuenta">← Volver a mi cuenta</Link>
      <p className="eyebrow">Flujo local de prueba</p>
      <h1 id="verification-title">Verificación de identidad.</h1>
      <div className="privacy-notice">
        <strong>Solo una imagen ficticia.</strong>
        <p>El archivo de prueba no representa una credencial real y no contiene datos personales. No subas una INE ni ningún otro documento auténtico. La revisión es solo académica, no acredita identidad y no habilita compras ni ventas.</p>
      </div>
      {!emailConfirmed && <p className="privacy-notice" role="status">Confirma tu correo antes de enviar la demostración.</p>}
      {error && <p className="field-error" role="status">No se pudo consultar el estado de la solicitud.</p>}
      {latest && (
        <div className="verification-history" aria-live="polite">
          <h2>Solicitud más reciente</h2>
          <p><strong>Estado:</strong> {latest.status.replaceAll("_", " ")}</p>
          <p><strong>Tipo:</strong> {latest.is_demo ? "Demostración ficticia" : "No disponible"}</p>
          <p><strong>Enviada:</strong> {new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short", timeZone: platformTimeZone }).format(new Date(latest.created_at))}</p>
        </div>
      )}
      <div className="verification-fixture">
        {/* Imagen estática generada localmente con marcas grandes FICTICIO/NO VÁLIDO. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/demo/verificacion-ficticia.png" width={960} height={600} alt="Tarjeta de demostración con las leyendas FICTICIO y NO ES UNA IDENTIFICACIÓN VÁLIDA" />
        <a className="quiet-link" download href="/demo/verificacion-ficticia.png">Descargar archivo ficticio para la prueba</a>
      </div>
      <DemoUploadForm disabled={disableUpload} />
      <p className="field-hint">El documento se conserva como máximo 7 días mientras espera revisión y se elimina al cerrar la revisión, a más tardar en 24 horas. La metadata y el historial se purgan después de 90 días. Consulta el borrador de privacidad.</p>
    </section>
  );
}
