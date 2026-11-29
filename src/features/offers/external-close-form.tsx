import { randomUUID } from "node:crypto";
import { closeListingExternallyAction } from "@/features/offers/actions";

export function ExternalCloseForm({ listingId }: { listingId: string }) {
  const inputId = `external-close-amount-${listingId}`;

  return (
    <form action={closeListingExternallyAction} className="external-close-form">
      <input name="listingId" type="hidden" value={listingId} />
      <input name="clientRequestId" type="hidden" value={randomUUID()} />
      <label className="form-field" htmlFor={inputId}>
        <span>Precio acordado fuera de Paradise (MXN)</span>
        <input
          autoComplete="off"
          id={inputId}
          inputMode="decimal"
          max="9999999999.99"
          min="0"
          name="amountMxn"
          pattern="[0-9]{1,10}(\\.[0-9]{1,2})?"
          placeholder="0.00"
          required
          step="0.01"
          type="number"
        />
      </label>
      <button className="button button--secondary button--small" type="submit">Registrar venta externa</button>
      <p className="field-hint">Solo registra que el artículo se vendió fuera de la plataforma. No registra pago, comisión ni ingreso de Paradise.</p>
    </form>
  );
}
