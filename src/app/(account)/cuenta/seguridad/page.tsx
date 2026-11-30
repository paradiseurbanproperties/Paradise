import Link from "next/link";
import { redirect } from "next/navigation";
import { NewPasswordForm } from "@/features/auth/new-password-form";
import { MfaEnrollment } from "@/features/auth/mfa-forms";
import { getCurrentIdentity } from "@/features/auth/dal";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { cancelAccountDeletionAction, requestAccountDeletionAction } from "@/features/privacy/deletion-actions";
import { getMyDeletionRequest } from "@/features/privacy/deletion-repository";

export const metadata = { title: "Seguridad de la cuenta", robots: { index: false, follow: false } };

export default async function AccountSecurityPage({ searchParams }: { searchParams: Promise<{ eliminacion?: string }> }) {
  const identity = await getCurrentIdentity();
  if (!identity) redirect("/iniciar-sesion?next=/cuenta/seguridad");
  const supabase = await createSupabaseServerClient();
  const [{ data: assurance }, deletion, query] = await Promise.all([
    supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
    getMyDeletionRequest(),
    searchParams,
  ]);

  return (
    <section aria-labelledby="security-title" className="account-card">
      <Link className="quiet-link" href="/cuenta">← Volver a mi cuenta</Link>
      <p className="eyebrow">Acceso a la cuenta</p>
      <h1 id="security-title">Seguridad y datos de tu cuenta.</h1>
      <NewPasswordForm />
      <section className="security-section" aria-labelledby="export-title">
        <h2 id="export-title">Tus datos</h2>
        <p>Descarga una copia JSON de los datos principales de tu cuenta y actividad.</p>
        <a className="button button--secondary" href="/api/cuenta/datos">Descargar mis datos</a>
      </section>
      <section className="security-section" aria-labelledby="deletion-title">
        <h2 id="deletion-title">Solicitud de eliminación de cuenta</h2>
        <p>La solicitud queda registrada para revisión. No elimina automáticamente tu cuenta ni tus datos.</p>
        {query.eliminacion === "solicitada" && <p role="status">Recibimos tu solicitud.</p>}
        {query.eliminacion === "cancelada" && <p role="status">Cancelaste tu solicitud pendiente.</p>}
        {(query.eliminacion === "error" || deletion.error) && <p role="alert">No pudimos actualizar la solicitud. Inténtalo de nuevo.</p>}
        {deletion.request?.status === "pending" ? (
          <>
            <p>Solicitud pendiente desde {new Intl.DateTimeFormat("es-MX", { dateStyle: "medium" }).format(new Date(deletion.request.requestedAt))}.</p>
            <form action={cancelAccountDeletionAction}><button className="button button--secondary" type="submit">Cancelar solicitud</button></form>
          </>
        ) : (
          <form action={requestAccountDeletionAction}><button className="button button--secondary" type="submit">Solicitar eliminación</button></form>
        )}
      </section>
      <section className="security-section" aria-labelledby="mfa-title">
        <h2 id="mfa-title">Autenticación de dos factores</h2>
        <p className="auth-card__intro">Las acciones administrativas de identidad requieren una sesión verificada con una app autenticadora.</p>
        {assurance?.currentLevel === "aal2"
          ? <p className="status-pill">Segundo factor verificado en esta sesión.</p>
          : <MfaEnrollment />}
      </section>
    </section>
  );
}
