import Link from "next/link";
import { redirect } from "next/navigation";
import { signOutAction } from "@/features/auth/actions";
import { getCurrentIdentity } from "@/features/auth/dal";
import { getPublicAvatarUrl } from "@/features/auth/avatar";
import { getMyUnreadNotificationCount } from "@/features/notifications/repository";
import { getMyUnreadDisputeNotificationCount } from "@/features/disputes/notification-repository";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata = { title: "Mi cuenta" };

export default async function AccountPage() {
  const [identity, supabase] = await Promise.all([
    getCurrentIdentity(),
    createSupabaseServerClient(),
  ]);
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user || !identity) redirect("/iniciar-sesion");
  const [unreadMessages, unreadDisputes] = await Promise.all([
    getMyUnreadNotificationCount(user.id),
    getMyUnreadDisputeNotificationCount(),
  ]);
  const unreadNotifications = unreadMessages + unreadDisputes;
  const avatarUrl = await getPublicAvatarUrl(identity.profile.avatar_path);

  return (
    <section aria-labelledby="account-title" className="account-card">
      <div className="account-profile-heading">
        <div aria-hidden="true" className="account-profile-heading__avatar">
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- Public avatar is served from Supabase Storage.
            <img alt="" height="64" src={avatarUrl} width="64" />
          ) : <span>{identity.profile.display_name.trim().slice(0, 1).toLocaleUpperCase("es-MX") || "P"}</span>}
        </div>
        <div>
          <h1 id="account-title">Hola, {identity.profile.display_name}.</h1>
          <Link className="quiet-link" href="/cuenta/perfil">Editar perfil</Link>
        </div>
      </div>
      <p className="auth-card__intro">Administra tu perfil, mensajes y seguridad desde este espacio privado.</p>
      <div className="account-status" aria-label="Estado de cuenta">
        <div>
          <span className="status-label">Correo</span>
          <strong>{user.email_confirmed_at ? "Confirmado" : "Pendiente de confirmar"}</strong>
        </div>
        <div>
          <span className="status-label">Identidad</span>
          <strong>Demostración ficticia disponible solo en local</strong>
        </div>
      </div>
      <nav aria-label="Acciones frecuentes" className="account-links">
        {identity.role === "admin" ? <Link className="account-link" href="/admin"><span>Panel de administración</span><span aria-hidden="true" className="account-link__arrow">→</span></Link> : null}
        <Link className="account-link" href="/cuenta/publicaciones"><span>Gestionar publicaciones</span><span aria-hidden="true" className="account-link__arrow">→</span></Link>
        <Link className="account-link" href="/cuenta/mensajes"><span>Ver mensajes</span><span aria-hidden="true" className="account-link__arrow">→</span></Link>
        <Link className="account-link" href="/cuenta/cartera"><span>Consultar mi cartera</span><span aria-hidden="true" className="account-link__arrow">→</span></Link>
        <Link className="account-link" href="/cuenta/notificaciones">
          <span>Ver notificaciones</span>
          {unreadNotifications > 0 ? <span className="account-link__count">{unreadNotifications} sin leer</span> : null}
          <span aria-hidden="true" className="account-link__arrow">→</span>
        </Link>
        <Link className="account-link" href="/cuenta/operaciones"><span>Consultar compras y ventas</span><span aria-hidden="true" className="account-link__arrow">→</span></Link>
      </nav>
      <form action={signOutAction}>
        <button className="button button--secondary" type="submit">Cerrar sesión</button>
      </form>
    </section>
  );
}
