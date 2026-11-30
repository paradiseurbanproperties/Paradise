import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentIdentity } from "@/features/auth/dal";
import { markNotificationReadAction } from "@/features/notifications/actions";
import { NotificationRealtimeRefresh } from "@/features/notifications/notification-realtime-refresh";
import { getMyNotifications, getMyUnreadNotificationCount } from "@/features/notifications/repository";
import { markDisputeNotificationReadAction } from "@/features/disputes/notification-actions";
import { getMyDisputeNotifications, getMyUnreadDisputeNotificationCount } from "@/features/disputes/notification-repository";

export const metadata: Metadata = {
  title: "Notificaciones",
  robots: { index: false, follow: false },
};

const notificationDate = new Intl.DateTimeFormat("es-MX", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/Mexico_City",
});

export default async function NotificationsPage() {
  const identity = await getCurrentIdentity();
  if (!identity) redirect("/iniciar-sesion?next=/cuenta/notificaciones");

  const [notifications, unreadCount, disputeNotifications, disputeUnreadCount] = await Promise.all([
    getMyNotifications(),
    getMyUnreadNotificationCount(identity.userId),
    getMyDisputeNotifications(),
    getMyUnreadDisputeNotificationCount(),
  ]);

  return (
    <section aria-labelledby="notifications-title" className="account-card account-card--wide notifications-page">
      <NotificationRealtimeRefresh userId={identity.userId} />
      <div className="conversation-page__topline">
        <Link className="quiet-link" href="/cuenta">← Volver a mi cuenta</Link>
        <span className="conversation-unread" aria-live="polite">{unreadCount + disputeUnreadCount} sin leer</span>
      </div>
      <p className="eyebrow">Tu cuenta</p>
      <h1 id="notifications-title">Notificaciones.</h1>
      <p className="auth-card__intro">Aquí aparecen mensajes y cambios en disputas de tus operaciones. Cada aviso solo es visible para su destinatario.</p>

      {notifications.length === 0 && disputeNotifications.length === 0 ? (
        <div className="empty-state conversation-empty">
          <h2>Aún no tienes notificaciones.</h2>
          <p>Cuando recibas un mensaje o cambie una disputa de tu operación, aparecerá aquí.</p>
          <Link className="button button--primary" href="/publicaciones">Explorar artículos</Link>
        </div>
      ) : null}
      {disputeNotifications.length > 0 ? <div aria-label="Avisos de disputas" className="notification-list">
        {disputeNotifications.map((notification) => <article
          aria-label={notification.readAt ? "Notificación leída" : "Notificación sin leer"}
          className={notification.readAt ? "notification-card" : "notification-card notification-card--unread"}
          key={notification.notificationId}
        >
          <div className="notification-card__content">
            <p className="notification-card__type">{notification.readAt ? "Leída" : "Nueva"} · Disputa</p>
            <h2>{notification.eventCode === "opened" ? "Se abrió un caso en tu operación" : notification.eventCode === "resolved" ? "Se registró una resolución" : "Se cerró el caso sin resolución favorable"}</h2>
            <p>Sobre: {notification.itemTitle}</p>
            <time dateTime={notification.createdAt}>{notificationDate.format(new Date(notification.createdAt))}</time>
          </div>
          <div className="notification-card__actions">
            <Link className="button button--primary button--small" href="/cuenta/disputas">Ver caso</Link>
            {!notification.readAt ? <form action={markDisputeNotificationReadAction}>
              <input type="hidden" name="notificationId" value={notification.notificationId} />
              <button className="button button--secondary button--small" type="submit">Marcar como leída</button>
            </form> : null}
          </div>
        </article>)}
      </div> : null}
      {notifications.length > 0 ? (
        <div aria-label="Avisos recibidos" className="notification-list">
          {notifications.map((notification) => (
            <article
              aria-label={notification.read_at ? "Notificación leída" : "Notificación sin leer"}
              className={notification.read_at ? "notification-card" : "notification-card notification-card--unread"}
              key={notification.notification_id}
            >
              <div className="notification-card__content">
                <p className="notification-card__type">{notification.read_at ? "Leída" : "Nueva"} · Nuevo mensaje</p>
                <h2>{notification.actor_display_name} te escribió</h2>
                <p>Sobre: {notification.listing_title}</p>
                <time dateTime={notification.created_at}>{notificationDate.format(new Date(notification.created_at))}</time>
              </div>
              <div className="notification-card__actions">
                <Link className="button button--primary button--small" href={`/cuenta/mensajes/${notification.conversation_id}`}>
                  Ver conversación
                </Link>
                {!notification.read_at ? (
                  <form action={markNotificationReadAction}>
                    <input name="notificationId" type="hidden" value={notification.notification_id} />
                    <button className="button button--secondary button--small" type="submit">Marcar como leída</button>
                  </form>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      ) : null}
      {notifications.length >= 100 || disputeNotifications.length >= 100 ? <p className="field-hint">Se muestran hasta 100 avisos recientes por tipo.</p> : null}
    </section>
  );
}
