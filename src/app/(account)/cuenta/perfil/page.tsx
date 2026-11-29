import Link from "next/link";
import { redirect } from "next/navigation";
import { ProfileForm } from "@/features/auth/profile-form";
import { getCurrentIdentity } from "@/features/auth/dal";

export const metadata = { title: "Editar perfil" };

export default async function EditProfilePage() {
  const identity = await getCurrentIdentity();
  if (!identity) redirect("/iniciar-sesion?next=/cuenta/perfil");

  return (
    <section aria-labelledby="profile-title" className="account-card">
      <Link className="quiet-link" href="/cuenta">← Volver a mi cuenta</Link>
      <p className="eyebrow">Tu identidad pública</p>
      <h1 id="profile-title">Edita tu perfil.</h1>
      <p className="auth-card__intro">El correo, los datos de identidad y la información financiera no se muestran en este perfil.</p>
      <ProfileForm profile={identity.profile} />
      <p className="public-profile-preview">Vista pública: <Link href={`/perfil/${identity.profile.username}`}>paradise/perfil/{identity.profile.username}</Link></p>
    </section>
  );
}
