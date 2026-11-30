import Link from "next/link";
import { redirect } from "next/navigation";
import { NewPasswordForm } from "@/features/auth/new-password-form";
import { MfaEnrollment } from "@/features/auth/mfa-forms";
import { getCurrentIdentity } from "@/features/auth/dal";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata = { title: "Seguridad de la cuenta" };

export default async function AccountSecurityPage() {
  const identity = await getCurrentIdentity();
  if (!identity) redirect("/iniciar-sesion?next=/cuenta/seguridad");
  const supabase = await createSupabaseServerClient();
  const { data: assurance } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();

  return (
    <section aria-labelledby="security-title" className="account-card">
      <Link className="quiet-link" href="/cuenta">← Volver a mi cuenta</Link>
      <p className="eyebrow">Acceso a la cuenta</p>
      <h1 id="security-title">Cambia tu contraseña.</h1>
      <NewPasswordForm />
      <section className="security-section" aria-labelledby="export-title">
        <h2 id="export-title">Tus datos</h2>
        <p>Descarga una copia JSON de los datos principales de tu cuenta y actividad.</p>
        <a className="button button--secondary" href="/api/cuenta/datos">Descargar mis datos</a>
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
