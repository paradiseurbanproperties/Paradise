import Link from "next/link";
import { redirect } from "next/navigation";
import { signOutAction } from "@/features/auth/actions";
import { getCurrentIdentity } from "@/features/auth/dal";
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

  return (
    <section aria-labelledby="account-title" className="account-card">
      <p className="eyebrow">Tu espacio Paradise</p>
      <h1 id="account-title">Hola, {identity.profile.display_name}.</h1>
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
      <nav aria-label="Opciones de cuenta" className="account-links">
        <Link className="account-link" href="/cuenta/perfil"><span>Perfil público</span><span aria-hidden="true">→</span></Link>
        <Link className="account-link" href="/cuenta/publicaciones"><span>Mis publicaciones</span><span aria-hidden="true">→</span></Link>
        <Link className="account-link" href="/cuenta/operaciones"><span>Mis compras y ventas</span><span aria-hidden="true">→</span></Link>
        <Link className="account-link" href="/cuenta/disputas"><span>Mis disputas</span><span aria-hidden="true">→</span></Link>
        <Link className="account-link" href="/cuenta/impacto"><span>Mi impacto</span><span aria-hidden="true">→</span></Link>
        <Link className="account-link" href="/cuenta/favoritos"><span>Mis favoritos</span><span aria-hidden="true">→</span></Link>
        <Link className="account-link" href="/cuenta/mensajes"><span>Mis mensajes</span><span aria-hidden="true">→</span></Link>
        <Link className="account-link" href="/cuenta/notificaciones"><span>Notificaciones{unreadNotifications > 0 ? ` (${unreadNotifications} sin leer)` : ""}</span><span aria-hidden="true">→</span></Link>
        <Link className="account-link" href="/cuenta/reportes"><span>Mis reportes</span><span aria-hidden="true">→</span></Link>
        <Link className="account-link" href="/cuenta/verificacion"><span>Verificación de demostración</span><span aria-hidden="true">→</span></Link>
        <Link className="account-link" href="/cuenta/seguridad"><span>Seguridad y contraseña</span><span aria-hidden="true">→</span></Link>
      </nav>
      <form action={signOutAction}>
        <button className="button button--secondary" type="submit">Cerrar sesión</button>
      </form>
    </section>
  );
}
