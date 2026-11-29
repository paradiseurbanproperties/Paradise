import { redirect } from "next/navigation";
import { MfaChallengeForm } from "@/features/auth/mfa-forms";
import { getSafeInternalPath } from "@/lib/security/safe-internal-path";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata = { title: "Verificación en dos pasos" };

export default async function MfaChallengePage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const query = await searchParams;
  const nextPath = getSafeInternalPath(query.next);
  const supabase = await createSupabaseServerClient();
  const [{ data: { user } }, { data: assurance }] = await Promise.all([
    supabase.auth.getUser(),
    supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
  ]);

  if (!user) redirect("/iniciar-sesion");
  if (assurance?.currentLevel === "aal2") redirect(nextPath);
  if (assurance?.nextLevel !== "aal2") redirect("/cuenta/seguridad");

  return (
    <section className="auth-card" aria-labelledby="mfa-challenge-title">
      <p className="eyebrow">Acceso protegido</p>
      <h1 id="mfa-challenge-title">Confirma que eres tú.</h1>
      <p className="auth-card__intro">Escribe el código temporal de tu aplicación autenticadora para continuar.</p>
      <MfaChallengeForm nextPath={nextPath} />
    </section>
  );
}
