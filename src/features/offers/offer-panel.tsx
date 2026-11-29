import { randomUUID } from "node:crypto";
import {
  cancelMarketTransactionAction,
  createListingOfferAction,
  respondToListingOfferAction,
} from "@/features/offers/actions";
import type { ConversationCommerce } from "@/features/offers/repository";

const offerStatusLabels: Record<string, string> = {
  pending: "Pendiente de respuesta",
  accepted: "Aceptada",
  rejected: "Rechazada",
  withdrawn: "Retirada",
  countered: "Respondida con una contraoferta",
  expired: "Vencida",
};

const transactionStatusLabels: Record<string, string> = {
  pending_payment: "Reserva pendiente de pago",
  cancelled: "Operación cancelada",
  externally_closed: "Cierre fuera de Paradise",
};

const mxn = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });
const dateTime = new Intl.DateTimeFormat("es-MX", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/Mexico_City",
});

function AmountField({ id }: { id: string }) {
  return (
    <label className="form-field" htmlFor={id}>
      <span>Importe de la oferta (MXN)</span>
      <input
        autoComplete="off"
        id={id}
        inputMode="decimal"
        max="9999999999.99"
        min="0"
        name="amountMxn"
        pattern="[0-9]{1,10}(\\.[0-9]{1,2})?"
        placeholder="450.00"
        required
        step="0.01"
        type="number"
      />
      <span className="field-hint">Escribe pesos con hasta dos decimales. La base calcula y guarda centavos enteros.</span>
    </label>
  );
}

export function OfferPanel({
  conversationId,
  currentUserId,
  canOperate,
  commerce,
}: {
  conversationId: string;
  currentUserId: string;
  canOperate: boolean;
  commerce: ConversationCommerce;
}) {
  const pendingOffer = commerce.offers.find((offer) => offer.status === "pending");
  const pendingTransaction = commerce.transactions.find((transaction) => transaction.status === "pending_payment");
  const canPropose = canOperate && commerce.canOffer && commerce.listingIsActive && !pendingTransaction;
  const isCountering = Boolean(pendingOffer && pendingOffer.to_user_id === currentUserId);

  return (
    <section aria-labelledby="offer-panel-title" className="conversation-commerce">
      <div>
        <p className="eyebrow">Compra y venta</p>
        <h2 id="offer-panel-title">Ofertas y operación</h2>
        <p className="field-hint">Paradise no ha recibido dinero: esta fase solo crea una reserva pendiente de pago.</p>
      </div>

      {commerce.transactions.length ? (
        <ol aria-label="Operaciones de esta conversación" className="offer-history">
          {commerce.transactions.map((transaction) => (
            <li className="offer-history__item" key={transaction.id}>
              <div>
                <strong>{transactionStatusLabels[transaction.status] ?? "Estado actualizado"}</strong>
                <p>{mxn.format(transaction.price_mxn_minor / 100)} · {transaction.channel === "external" ? "Declarada fuera de Paradise" : "Venta en Paradise"}</p>
                <time dateTime={transaction.created_at}>{dateTime.format(new Date(transaction.created_at))}</time>
              </div>
              {transaction.status === "pending_payment" ? (
                <form action={cancelMarketTransactionAction}>
                  <input name="transactionId" type="hidden" value={transaction.id} />
                  <button className="button button--secondary button--small" type="submit">Cancelar antes del pago</button>
                </form>
              ) : null}
            </li>
          ))}
        </ol>
      ) : null}

      {commerce.offers.length ? (
        <ol aria-label="Historial de ofertas" className="offer-history">
          {[...commerce.offers].reverse().map((offer) => {
            const isOwn = offer.from_user_id === currentUserId;
            return (
              <li className="offer-history__item" key={offer.id}>
                <div>
                  <strong>{isOwn ? "Tu oferta" : "Oferta recibida"} · {offerStatusLabels[offer.status] ?? "Estado actualizado"}</strong>
                  <p>{mxn.format(offer.amount_mxn_minor / 100)}</p>
                  <time dateTime={offer.created_at}>{dateTime.format(new Date(offer.created_at))}</time>
                  {offer.status === "pending" ? <p className="field-hint">Vence {dateTime.format(new Date(offer.expires_at))}</p> : null}
                </div>
                {pendingOffer?.id === offer.id ? (
                  <div className="offer-history__actions">
                    {isOwn ? (
                      <form action={respondToListingOfferAction}>
                        <input name="offerId" type="hidden" value={offer.id} />
                        <input name="action" type="hidden" value="withdraw" />
                        <button className="button button--secondary button--small" type="submit">Retirar oferta</button>
                      </form>
                    ) : (
                      <>
                        <form action={respondToListingOfferAction}>
                          <input name="offerId" type="hidden" value={offer.id} />
                          <input name="action" type="hidden" value="accept" />
                          <button className="button button--primary button--small" disabled={!canOperate} type="submit">Aceptar y reservar</button>
                        </form>
                        <form action={respondToListingOfferAction}>
                          <input name="offerId" type="hidden" value={offer.id} />
                          <input name="action" type="hidden" value="reject" />
                          <button className="button button--secondary button--small" disabled={!canOperate} type="submit">Rechazar</button>
                        </form>
                      </>
                    )}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="empty-state">Todavía no hay ofertas para este artículo.</p>
      )}

      {pendingOffer && isCountering && canPropose ? (
        <form action={createListingOfferAction} className="auth-form offer-form">
          <input name="conversationId" type="hidden" value={conversationId} />
          <input name="clientRequestId" type="hidden" value={randomUUID()} />
          <input name="parentOfferId" type="hidden" value={pendingOffer.id} />
          <AmountField id={`counteroffer-amount-${conversationId}`} />
          <button className="button button--secondary" type="submit">Enviar contraoferta</button>
        </form>
      ) : null}

      {!pendingOffer && canPropose ? (
        <form action={createListingOfferAction} className="auth-form offer-form">
          <input name="conversationId" type="hidden" value={conversationId} />
          <input name="clientRequestId" type="hidden" value={randomUUID()} />
          <input name="parentOfferId" type="hidden" value="" />
          <AmountField id={`offer-amount-${conversationId}`} />
          <button className="button button--primary" type="submit">Enviar oferta</button>
        </form>
      ) : null}

      {!commerce.listingIsActive && !pendingTransaction ? (
        <p className="field-hint">El artículo ya no está disponible para nuevas ofertas.</p>
      ) : null}
      {!canOperate && commerce.listingIsActive ? (
        <p className="privacy-notice">Para proponer o responder se requiere cuenta activa, correo confirmado e identidad aprobada. <a href="/cuenta/verificacion">Revisa tu verificación</a>.</p>
      ) : null}
    </section>
  );
}
