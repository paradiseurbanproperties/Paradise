import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { platformTimeZone } from "@/config/locale";
import { getPublicProfileByUsername } from "@/features/auth/dal";

type ProfilePageProps = { params: Promise<{ username: string }> };

export async function generateMetadata({ params }: ProfilePageProps): Promise<Metadata> {
  const { username } = await params;
  if (!/^[a-z0-9_]{3,30}$/.test(username)) return { title: "Perfil no encontrado" };
  const profile = await getPublicProfileByUsername(username);
  return profile
    ? { title: `Perfil de ${profile.display_name}`, description: profile.bio || `Perfil público de ${profile.display_name} en Paradise.` }
    : { title: "Perfil no encontrado" };
}

export default async function PublicProfilePage({ params }: ProfilePageProps) {
  const { username } = await params;
  if (!/^[a-z0-9_]{3,30}$/.test(username)) notFound();
  const profile = await getPublicProfileByUsername(username);
  if (!profile) notFound();

  const joined = new Intl.DateTimeFormat("es-MX", {
    dateStyle: "long",
    timeZone: platformTimeZone,
  }).format(new Date(profile.created_at));

  return (
    <main className="container public-profile" id="contenido">
      <section aria-labelledby="profile-title" className="profile-card">
        <div aria-hidden="true" className="profile-avatar">{profile.display_name.trim().slice(0, 1).toLocaleUpperCase("es-MX")}</div>
        <p className="eyebrow">Comunidad Paradise</p>
        <h1 id="profile-title">{profile.display_name}</h1>
        <p className="profile-username">@{profile.username}</p>
        {profile.bio ? <p className="profile-bio">{profile.bio}</p> : null}
        {profile.municipality ? <p className="profile-location">{profile.municipality}</p> : null}
        <p className="profile-joined">En Paradise desde {joined}</p>
        <p className="profile-note">La actividad comercial y las reseñas se mostrarán cuando esos módulos estén implementados.</p>
      </section>
    </main>
  );
}
