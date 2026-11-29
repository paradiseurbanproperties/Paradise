import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentIdentity } from "@/features/auth/dal";
import { setConversationArchivedAction } from "@/features/messaging/actions";
import { getMyConversationSummaries } from "@/features/messaging/repository";

export const metadata: Metadata = {
  title: "Mis mensajes",
  robots: { index: false, follow: false },
};

const messageDate = new Intl.DateTimeFormat("es-MX", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/Mexico_City",
});

export default async function MessagesInboxPage({
  searchParams,
}: {
  searchParams: Promise<{ vista?: string | string[]; actualizacion?: string | string[] }>;
}) {
  const [identity, summaries, query] = await Promise.all([
    getCurrentIdentity(),
    getMyConversationSummaries(),
    searchParams,
  ]);
  if (!identity) redirect("/iniciar-sesion?next=/cuenta/mensajes");

  const view = Array.isArray(query.vista) ? query.vista[0] : query.vista;
  const archivedView = view === "archivadas";
  const visibleConversations = summaries.filter((conversation) => conversation.is_archived === archivedView);
  const update = Array.isArray(query.actualizacion) ? query.actualizacion[0] : query.actualizacion;

  return (
    <section aria-labelledby="messages-title" className="account-card account-card--wide conversation-inbox">
      <p className="eyebrow">Tu cuenta</p>
      <h1 id="messages-title">Mis mensajes.</h1>
      <p className="auth-card__intro">Las conversaciones son privadas entre tú y la otra persona participante. Paradise no muestra un inbox general a los administradores.</p>

      {update === "archivada" ? <p className="form-feedback form-feedback--success" role="status">La conversación se archivó en tu bandeja.</p> : null}
      {update === "restaurada" ? <p className="form-feedback form-feedback--success" role="status">La conversación volvió a tu bandeja activa.</p> : null}
      {update === "error" ? <p className="field-error" role="alert">No se pudo actualizar la conversación.</p> : null}

      <nav aria-label="Filtrar conversaciones" className="conversation-tabs">
        <Link aria-current={!archivedView ? "page" : undefined} className={!archivedView ? "conversation-tab conversation-tab--active" : "conversation-tab"} href="/cuenta/mensajes">Activas</Link>
        <Link aria-current={archivedView ? "page" : undefined} className={archivedView ? "conversation-tab conversation-tab--active" : "conversation-tab"} href="/cuenta/mensajes?vista=archivadas">Archivadas</Link>
      </nav>

      {visibleConversations.length === 0 ? (
        <div className="empty-state conversation-empty">
          <h2>{archivedView ? "No tienes conversaciones archivadas." : "Aún no tienes mensajes."}</h2>
          <p>{archivedView ? "Cuando archives una conversación, aparecerá aquí." : "Puedes escribirle a la persona vendedora desde la ficha de un artículo activo."}</p>
          {!archivedView ? <Link className="button button--primary" href="/publicaciones">Explorar artículos</Link> : null}
        </div>
      ) : (
        <div className="conversation-list" aria-label={archivedView ? "Conversaciones archivadas" : "Conversaciones activas"}>
          {visibleConversations.map((conversation) => (
            <article className="conversation-summary" key={conversation.conversation_id}>
              <Link className="conversation-summary__main" href={`/cuenta/mensajes/${conversation.conversation_id}`}>
                <div className="conversation-summary__heading">
                  <span className="conversation-summary__person">{conversation.other_display_name}</span>
                  {conversation.unread_count > 0 ? <span className="conversation-unread">{conversation.unread_count} sin leer</span> : null}
                </div>
                <span className="conversation-summary__listing">{conversation.listing_title}</span>
                <span className="conversation-summary__preview">{conversation.latest_message_preview ?? "Abre la conversación"}</span>
                {conversation.latest_message_at ? <time className="conversation-summary__date" dateTime={conversation.latest_message_at}>{messageDate.format(new Date(conversation.latest_message_at))}</time> : null}
              </Link>
              <form action={setConversationArchivedAction}>
                <input name="conversationId" type="hidden" value={conversation.conversation_id} />
                <input name="archived" type="hidden" value={String(!archivedView)} />
                <button className="button button--secondary button--small" type="submit">{archivedView ? "Restaurar" : "Archivar"}</button>
              </form>
            </article>
          ))}
        </div>
      )}
      {summaries.length >= 100 ? <p className="field-hint">Se muestran las 100 conversaciones más recientes.</p> : null}
      <Link className="quiet-link conversation-back" href="/cuenta">Volver a mi cuenta</Link>
    </section>
  );
}
