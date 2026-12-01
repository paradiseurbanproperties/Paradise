import { randomUUID } from "node:crypto";
import Link from "next/link";
import { startListingConversationAction } from "@/features/messaging/actions";

type ListingContactProps = {
  listingId: string;
  listingTitle: string;
  wholesaleMinQuantity: number | null;
  isAuthenticated: boolean;
  isOwnListing: boolean;
  canMessage: boolean;
  conversationId: string | null;
  feedback?: string;
};

export function ListingContact({
  listingId,
  listingTitle,
  wholesaleMinQuantity,
  isAuthenticated,
  isOwnListing,
  canMessage,
  conversationId,
  feedback,
}: ListingContactProps) {
  return (
    <section aria-labelledby="listing-contact-title" className="listing-contact-card" id="contactar">
      <p className="eyebrow">Conversación privada</p>
      <h2 id="listing-contact-title">¿Te interesa este artículo?</h2>
      {feedback === "limite" ? <p className="field-error" role="alert">Alcanzaste el límite temporal de mensajes. Espera un minuto e inténtalo de nuevo.</p> : null}
      {feedback === "no-disponible" ? <p className="field-error" role="alert">No se pudo iniciar la conversación. Confirma tu correo, revisa tu verificación y asegúrate de que el artículo siga disponible.</p> : null}
      {feedback === "cotizacion-invalida" ? <p className="field-error" role="alert">La cantidad debe alcanzar el mínimo de mayoreo indicado.</p> : null}
      {feedback === "error" || feedback === "invalid" ? <p className="field-error" role="alert">No se pudo iniciar la conversación. Actualiza el artículo e inténtalo otra vez.</p> : null}

      {isOwnListing ? (
        <p className="field-hint">Esta es una publicación de tu cuenta.</p>
      ) : conversationId ? (
        <>
          <p className="field-hint">Ya tienes una conversación para este artículo.</p>
          <Link className="button button--primary" href={`/cuenta/mensajes/${conversationId}`}>Abrir conversación</Link>
          {wholesaleMinQuantity !== null ? (
            <form action={startListingConversationAction} className="conversation-start-form">
              <input name="listingId" type="hidden" value={listingId} />
              <input name="clientMessageId" type="hidden" value={randomUUID()} />
              <input name="body" type="hidden" value="Hola, me interesa el precio por volumen. ¿Me pueden enviar una cotización?" />
              <label className="form-field" htmlFor="quote-quantity-existing">
                <span>Solicitar cotización desde {wholesaleMinQuantity} unidades</span>
                <input id="quote-quantity-existing" inputMode="numeric" max="1000000" min={wholesaleMinQuantity} name="quoteQuantity" required type="number" />
              </label>
              <button className="button button--secondary" type="submit">Enviar solicitud de cotización</button>
            </form>
          ) : null}
        </>
      ) : !isAuthenticated ? (
        <>
          <p className="field-hint">Inicia sesión y verifica tu cuenta para escribirle a la persona vendedora.</p>
          <Link className="button button--primary" href={`/iniciar-sesion?next=${encodeURIComponent(`/publicaciones/${listingId}`)}`}>Iniciar sesión para contactar</Link>
        </>
      ) : !canMessage ? (
        <>
          <p className="field-hint">Para enviar mensajes necesitas una cuenta activa, correo confirmado e identidad aprobada.</p>
          <Link className="button button--secondary" href="/cuenta/verificacion">Revisar verificación</Link>
        </>
      ) : (
        <form action={startListingConversationAction} className="conversation-start-form">
          <input name="listingId" type="hidden" value={listingId} />
          <input name="clientMessageId" type="hidden" value={randomUUID()} />
          <label className="form-field" htmlFor="initial-message">
            <span>Primer mensaje para {listingTitle}</span>
            <textarea autoComplete="off" id="initial-message" maxLength={2000} minLength={1} name="body" placeholder="Hola, ¿sigue disponible?" required rows={3} />
          </label>
          {wholesaleMinQuantity !== null ? (
            <label className="form-field" htmlFor="quote-quantity">
              <span>Solicitar cotización de mayoreo (opcional)</span>
              <input id="quote-quantity" inputMode="numeric" max="1000000" min={wholesaleMinQuantity} name="quoteQuantity" placeholder={`Desde ${wholesaleMinQuantity} unidades`} type="number" />
              <span className="field-hint">Al indicar una cantidad, el mensaje incluirá una solicitud de precio por volumen.</span>
            </label>
          ) : null}
          <p className="field-hint">La conversación solo será visible para ti y la persona vendedora.</p>
          <button className="button button--primary" type="submit">Enviar mensaje</button>
        </form>
      )}
    </section>
  );
}
