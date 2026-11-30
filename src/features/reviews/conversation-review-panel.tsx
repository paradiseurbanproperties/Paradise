import Link from "next/link";
import { platformTimeZone } from "@/config/locale";
import { respondToTransactionReviewAction, submitTransactionReviewAction } from "@/features/reviews/actions";
import type { ConversationReviewState } from "@/features/reviews/repository";

const dateTime = new Intl.DateTimeFormat("es-MX", {
  dateStyle: "long",
  timeZone: platformTimeZone,
});

export function ConversationReviewPanel({
  state,
  conversationId,
  username,
}: {
  state: ConversationReviewState | null;
  conversationId: string;
  username: string;
}) {
  if (!state) return null;

  return (
    <section aria-labelledby="transaction-review-title" className="transaction-review-panel">
      <p className="eyebrow">Compra verificada</p>
      <h2 id="transaction-review-title">Opiniones de esta operación</h2>
      <p className="field-hint">Cada participante puede opinar una vez. Las dos opiniones se revelan juntas o al terminar el plazo del {dateTime.format(new Date(state.review_window_ends_at))}.</p>

      {state.can_review ? (
        <form action={submitTransactionReviewAction} className="auth-form transaction-review-form">
          <input name="conversationId" type="hidden" value={conversationId} />
          <input name="transactionId" type="hidden" value={state.transaction_id} />
          <label className="form-field" htmlFor={`review-rating-${state.transaction_id}`}>
            <span>Calificación</span>
            <select defaultValue="5" id={`review-rating-${state.transaction_id}`} name="rating" required>
              <option value="5">5 estrellas · Excelente</option>
              <option value="4">4 estrellas · Muy bien</option>
              <option value="3">3 estrellas · Bien</option>
              <option value="2">2 estrellas · Puede mejorar</option>
              <option value="1">1 estrella · Mala experiencia</option>
            </select>
          </label>
          <label className="form-field" htmlFor={`review-comment-${state.transaction_id}`}>
            <span>Tu opinión (5 a 1,000 caracteres)</span>
            <textarea id={`review-comment-${state.transaction_id}`} maxLength={1000} minLength={5} name="comment" required rows={4} />
          </label>
          <p className="field-hint">La opinión queda inmutable después de enviarla. Evita incluir datos personales.</p>
          <button className="button button--primary" type="submit">Guardar opinión</button>
        </form>
      ) : state.your_review_id ? (
        <div className="review-private-status" role="status">
          <strong>{state.your_review_status === "hidden" ? "Tu opinión fue retirada durante la moderación." : "Tu opinión quedó guardada."}</strong>
          <p>{state.your_review_visible ? "La publicación ya está visible en el perfil público." : "Se mostrará cuando la otra persona opine o venza el plazo. No puedes editar ni volver a enviarla."}</p>
        </div>
      ) : (
        <p className="privacy-notice">El plazo para opinar terminó o esta cuenta ya no cumple los requisitos para participar.</p>
      )}

      {state.received_review_id ? (
        <article className="review-received-card">
          <h3>Opinión recibida</h3>
          <p className="review-card__rating" aria-label={`${state.received_rating} de 5 estrellas`}>{"★".repeat(state.received_rating)}{"☆".repeat(5 - state.received_rating)}</p>
          <blockquote>{state.received_comment}</blockquote>
          <p className="field-hint">De <Link href={`/perfil/${state.received_reviewer_username}`}>{state.received_reviewer_display_name} (@{state.received_reviewer_username})</Link></p>
          {state.received_response ? <div className="review-response"><strong>Tu respuesta</strong><p>{state.received_response}</p></div> : null}
          {state.can_respond ? (
            <form action={respondToTransactionReviewAction} className="auth-form">
              <input name="reviewId" type="hidden" value={state.received_review_id} />
              <input name="username" type="hidden" value={username} />
              <label className="form-field" htmlFor={`review-response-${state.received_review_id}`}>
                <span>Tu respuesta pública (5 a 500 caracteres)</span>
                <textarea id={`review-response-${state.received_review_id}`} maxLength={500} minLength={5} name="response" required rows={3} />
              </label>
              <button className="button button--secondary" type="submit">Responder una vez</button>
            </form>
          ) : null}
        </article>
      ) : null}
    </section>
  );
}
