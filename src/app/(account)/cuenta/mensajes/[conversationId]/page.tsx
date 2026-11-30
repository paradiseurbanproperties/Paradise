import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { getCurrentIdentity } from "@/features/auth/dal";
import { canCurrentUserSendMessages, getConversationDetail } from "@/features/messaging/repository";
import { ConversationThread } from "@/features/messaging/conversation-thread";
import { reportConversationAction, setConversationArchivedAction, setConversationBlockedAction } from "@/features/messaging/actions";
import { conversationReportReasonCodes } from "@/features/messaging/schemas";
import { getConversationCommerce } from "@/features/offers/repository";
import { OfferPanel } from "@/features/offers/offer-panel";
import { ConversationReviewPanel } from "@/features/reviews/conversation-review-panel";
import { getConversationReviewState } from "@/features/reviews/repository";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Conversación",
  robots: { index: false, follow: false },
};

const reportLabels: Record<(typeof conversationReportReasonCodes)[number], string> = {
  spam: "Spam o mensajes repetitivos",
  harassment: "Acoso o amenazas",
  scam: "Posible fraude",
  unsafe_item: "Artículo o intercambio inseguro",
  privacy: "Exposición de datos personales",
  other: "Otro motivo",
};

const messageDate = new Intl.DateTimeFormat("es-MX", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "America/Mexico_City",
});

export default async function ConversationPage({
  params,
  searchParams,
}: {
  params: Promise<{ conversationId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ conversationId: rawId }, identity, query] = await Promise.all([params, getCurrentIdentity(), searchParams]);
  const parsedId = z.string().uuid().safeParse(rawId);
  if (!parsedId.success) notFound();
  if (!identity) redirect(`/iniciar-sesion?next=${encodeURIComponent(`/cuenta/mensajes/${parsedId.data}`)}`);

  const [conversation, canSend, commerce, reviewState] = await Promise.all([
    getConversationDetail(parsedId.data),
    canCurrentUserSendMessages(identity.userId),
    getConversationCommerce(parsedId.data, identity.userId),
    getConversationReviewState(parsedId.data, identity.userId),
  ]);
  if (!conversation || !commerce) notFound();
  const blockStatus = Array.isArray(query.bloqueo) ? query.bloqueo[0] : query.bloqueo;
  const reportStatus = Array.isArray(query.reporte) ? query.reporte[0] : query.reporte;
  const offerStatus = Array.isArray(query.oferta) ? query.oferta[0] : query.oferta;
  const operationStatus = Array.isArray(query.operacion) ? query.operacion[0] : query.operacion;
  const paymentStatus = Array.isArray(query.pago) ? query.pago[0] : query.pago;
  const refundStatus = Array.isArray(query.reembolso) ? query.reembolso[0] : query.reembolso;
  const reviewStatus = Array.isArray(query.resena) ? query.resena[0] : query.resena;

  return (
    <section aria-labelledby="conversation-title" className="account-card account-card--wide conversation-page">
      <div className="conversation-page__topline">
        <Link className="quiet-link" href="/cuenta/mensajes">← Volver a mensajes</Link>
        <Link className="quiet-link" href={`/publicaciones/${conversation.listingId}`}>Ver artículo</Link>
      </div>
      <p className="eyebrow">Artículo</p>
      <h1 id="conversation-title">{conversation.listingTitle}</h1>
      <p className="auth-card__intro">Conversación con {conversation.otherParticipant.displayName} (@{conversation.otherParticipant.username}).</p>
      {blockStatus === "activo" ? <p className="form-feedback" role="status">Bloqueaste a esta persona. No se enviarán nuevos mensajes en esta conversación.</p> : null}
      {blockStatus === "quitado" ? <p className="form-feedback form-feedback--success" role="status">Quitaste el bloqueo de esta conversación.</p> : null}
      {blockStatus === "error" ? <p className="field-error" role="alert">No se pudo actualizar el bloqueo.</p> : null}
      {reportStatus === "enviado" ? <p className="form-feedback form-feedback--success" role="status">El reporte quedó registrado para revisión.</p> : null}
      {reportStatus === "duplicado" ? <p className="form-feedback" role="status">Ya enviaste un reporte abierto sobre esta conversación.</p> : null}
      {reportStatus === "no-disponible" || reportStatus === "error" || reportStatus === "invalid" ? <p className="field-error" role="alert">No se pudo registrar el reporte. Revisa los campos e inténtalo de nuevo.</p> : null}
      {offerStatus === "enviada" ? <p className="form-feedback form-feedback--success" role="status">Tu oferta quedó registrada. La otra persona podrá verla en esta conversación.</p> : null}
      {offerStatus === "contraoferta" ? <p className="form-feedback form-feedback--success" role="status">Tu contraoferta quedó registrada.</p> : null}
      {offerStatus === "aceptada" ? <p className="form-feedback form-feedback--success" role="status">La oferta fue aceptada y el artículo quedó reservado. El pago aún no se ha realizado.</p> : null}
      {offerStatus === "rechazada" ? <p className="form-feedback" role="status">La oferta fue rechazada.</p> : null}
      {offerStatus === "retirada" ? <p className="form-feedback" role="status">Retiraste tu oferta.</p> : null}
      {offerStatus === "expirada" ? <p className="form-feedback" role="status">La oferta ya había vencido y no se puede aceptar.</p> : null}
      {offerStatus === "cerrada" || offerStatus === "pendiente" ? <p className="form-feedback" role="status">La publicación o la oferta cambió. Se cargó su estado actual antes de completar la acción.</p> : null}
      {offerStatus === "invalida" || offerStatus === "no-disponible" || offerStatus === "error" ? <p className="field-error" role="alert">No se pudo completar la oferta. Revisa la disponibilidad y los permisos de tu cuenta.</p> : null}
      {operationStatus === "cancelada" ? <p className="form-feedback form-feedback--success" role="status">La operación se canceló antes del pago y el artículo volvió a estar disponible.</p> : null}
      {operationStatus === "entregada" ? <p className="form-feedback form-feedback--success" role="status">La entrega quedó registrada por el vendedor.</p> : null}
      {operationStatus === "completada" ? <p className="form-feedback form-feedback--success" role="status">La compra quedó completada.</p> : null}
      {operationStatus === "cerrada" ? <p className="form-feedback" role="status">Esta operación ya no está pendiente de pago.</p> : null}
      {operationStatus === "no-disponible" || operationStatus === "error" || operationStatus === "invalida" ? <p className="field-error" role="alert">No se pudo cancelar la operación.</p> : null}
      {paymentStatus === "simulado" ? <p className="form-feedback form-feedback--success" role="status">El resultado de éxito fue simulado. No se realizó ningún cobro ni transferencia.</p> : null}
      {paymentStatus === "fallido" ? <p className="form-feedback" role="status">El simulador registró un intento fallido. Puedes iniciar otro intento.</p> : null}
      {paymentStatus === "pendiente" ? <p className="form-feedback" role="status">El intento sigue pendiente. Puedes resolverlo desde el mismo formulario.</p> : null}
      {paymentStatus === "cancelado" ? <p className="form-feedback" role="status">El intento simulado quedó cancelado. Puedes iniciar otro.</p> : null}
      {paymentStatus === "cerrado" ? <p className="form-feedback" role="status">La operación ya no admite un intento de pago.</p> : null}
      {paymentStatus === "no-disponible" || paymentStatus === "error" || paymentStatus === "invalido" ? <p className="field-error" role="alert">No se pudo registrar el intento simulado. Revisa el estado de la operación e inténtalo de nuevo.</p> : null}
      {refundStatus === "simulado" ? <p className="form-feedback form-feedback--success" role="status">El reembolso quedó registrado en el simulador. No se movió dinero real.</p> : null}
      {refundStatus === "cerrado" || refundStatus === "no-disponible" ? <p className="form-feedback" role="status">Esta operación ya no admite ese reembolso simulado.</p> : null}
      {refundStatus === "error" || refundStatus === "invalido" ? <p className="field-error" role="alert">No se pudo registrar el reembolso simulado.</p> : null}
      {reviewStatus === "guardada" ? <p className="form-feedback form-feedback--success" role="status">Tu opinión quedó guardada; su contenido no se puede editar.</p> : null}
      {reviewStatus === "duplicada" ? <p className="form-feedback" role="status">Ya enviaste una opinión para esta transacción.</p> : null}
      {reviewStatus === "ventana-cerrada" ? <p className="form-feedback" role="status">El plazo para opinar terminó.</p> : null}
      {reviewStatus === "no-disponible" || reviewStatus === "invalida" || reviewStatus === "error" ? <p className="field-error" role="alert">No se pudo guardar la opinión. Comprueba el estado de la cuenta y la transacción.</p> : null}

      {!canSend ? <p className="privacy-notice">Tu cuenta puede consultar el historial, pero no puede enviar mensajes ahora. Para enviar, se requiere cuenta activa, correo confirmado e identidad aprobada. <Link href="/cuenta/verificacion">Revisa tu verificación</Link>.</p> : null}

      <OfferPanel
        canOperate={canSend && !conversation.isBlockedByCurrentUser}
        commerce={commerce}
        conversationId={conversation.id}
        currentUserId={conversation.currentUserId}
      />

      <ConversationReviewPanel
        conversationId={conversation.id}
        state={reviewState}
        username={identity.profile.username}
      />

      <ConversationThread
        canSend={canSend && !conversation.isBlockedByCurrentUser}
        conversationId={conversation.id}
        currentUserId={conversation.currentUserId}
        initialMessages={conversation.messages}
      />

      <div className="conversation-actions">
        <form action={setConversationBlockedAction}>
          <input name="conversationId" type="hidden" value={conversation.id} />
          <input name="blocked" type="hidden" value={String(!conversation.isBlockedByCurrentUser)} />
          <button className="button button--secondary button--small" type="submit">
            {conversation.isBlockedByCurrentUser ? "Quitar bloqueo" : `Bloquear a ${conversation.otherParticipant.displayName}`}
          </button>
        </form>
        <form action={setConversationArchivedAction}>
          <input name="conversationId" type="hidden" value={conversation.id} />
          <input name="archived" type="hidden" value={String(!conversation.isArchived)} />
          <button className="button button--secondary button--small" type="submit">{conversation.isArchived ? "Restaurar en bandeja" : "Archivar conversación"}</button>
        </form>
      </div>

      <details className="conversation-report">
        <summary>Reportar a esta persona</summary>
        <form action={reportConversationAction} className="auth-form">
          <input name="conversationId" type="hidden" value={conversation.id} />
          <label className="form-field" htmlFor="report-reason">
            <span>Motivo</span>
            <select id="report-reason" name="reasonCode" required>
              {conversationReportReasonCodes.map((reason) => <option key={reason} value={reason}>{reportLabels[reason]}</option>)}
            </select>
          </label>
          <label className="form-field" htmlFor="report-message">
            <span>Mensaje relacionado (opcional)</span>
            <select defaultValue="" id="report-message" name="messageId">
              <option value="">Sin mensaje concreto</option>
              {conversation.messages.filter((message) => message.senderId !== conversation.currentUserId).map((message) => (
                <option key={message.id} value={message.id}>{messageDate.format(new Date(message.createdAt))} · {message.body.slice(0, 60)}</option>
              ))}
            </select>
          </label>
          <label className="form-field" htmlFor="report-details">
            <span>Detalles (opcional, hasta 1,000 caracteres)</span>
            <textarea id="report-details" maxLength={1000} name="details" rows={3} />
          </label>
          <button className="button button--secondary" type="submit">Enviar reporte</button>
        </form>
        <p className="field-hint">El reporte guarda una referencia al mensaje, no una copia de su contenido. Solo personal autorizado de moderación podrá revisarlo mediante un flujo auditado.</p>
      </details>
    </section>
  );
}
