import Link from "next/link";
import { redirect } from "next/navigation";
import { NewPasswordForm } from "@/features/auth/new-password-form";
import { getCurrentIdentity } from "@/features/auth/dal";

export const metadata = { title: "Seguridad de la cuenta" };

export default async function AccountSecurityPage() {
  const identity = await getCurrentIdentity();
  if (!identity) redirect("/iniciar-sesion?next=/cuenta/seguridad");

  return (
    <section aria-labelledby="security-title" className="account-card">
      <Link className="quiet-link" href="/cuenta">← Volver a mi cuenta</Link>
      <p className="eyebrow">Acceso a la cuenta</p>
      <h1 id="security-title">Cambia tu contraseña.</h1>
      <NewPasswordForm />
    </section>
  );
}
