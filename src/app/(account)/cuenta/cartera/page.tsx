import { randomUUID } from "node:crypto";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentIdentity } from "@/features/auth/dal";
import { canCurrentUserSendMessages } from "@/features/messaging/repository";
import {
  cancelMySellerWalletTransferAction,
  requestSellerWalletTransferAction,
} from "@/features/wallet/actions";
import { getMySellerWallet } from "@/features/wallet/repository";

export const metadata = { title: "Cartera" };

const entryLabels = {
  sale_release: "Venta completada",
  transfer_requested: "Saldo reservado para solicitud de retiro",
  transfer_cancelled: "Saldo devuelto a disponible",
} as const;

const requestStatusLabels = {
  requested: "Solicitud pendiente",
  cancelled: "Cancelada por ti",
  rejected: "Cancelada por administración",
} as const;

function dateLabel(value: string) {
  return new Intl.DateTimeFormat("es-MX", {
    dateStyle: "medium",
    timeZone: "America/Mexico_City",
  }).format(new Date(value));
}

function formatWalletMxn(value: string | number) {
  const minor = BigInt(value);
  const hundred = BigInt(100);
  const pesos = (minor / hundred).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const cents = (minor % hundred).toString().padStart(2, "0");
  return `MXN $${pesos}.${cents}`;
}

function toAmountInput(value: string) {
  const minor = BigInt(value);
  const hundred = BigInt(100);
  return `${minor / hundred}.${(minor % hundred).toString().padStart(2, "0")}`;
}

export default async function SellerWalletPage({
  searchParams,
}: {
  searchParams: Promise<{ resultado?: string; cartera?: string }>;
}) {
  const identity = await getCurrentIdentity();
  if (!identity) redirect("/iniciar-sesion?next=/cuenta/cartera");

  const [query, walletResult, canRequestTransfer] = await Promise.all([
    searchParams,
    getMySellerWallet(identity.userId),
    canCurrentUserSendMessages(identity.userId),
  ]);
  const wallet = walletResult.wallet;
  const availableMxnMinor = wallet?.availableMxnMinor ?? "0";
  const maxAmountMxn = toAmountInput(availableMxnMinor);

  return (
    <section className="account-card account-card--wide seller-wallet" aria-labelledby="seller-wallet-title">
      <Link className="quiet-link" href="/cuenta">← Volver a mi cuenta</Link>
      <p className="eyebrow">Ventas completadas</p>
      <h1 id="seller-wallet-title">Mi cartera</h1>
      <p className="auth-card__intro">El saldo se acredita cuando una operación se completa o una reclamación se resuelve a favor del vendedor.</p>

      {query.resultado === "solicitud" ? <p className="form-feedback form-feedback--success" role="status">Registramos tu solicitud. El importe queda reservado mientras está pendiente.</p> : null}
      {query.resultado === "cancelada" ? <p className="form-feedback form-feedback--success" role="status">Cancelamos la solicitud y devolvimos el importe al saldo disponible.</p> : null}
      {query.resultado === "saldo-insuficiente" ? <p className="field-error" role="alert">El saldo disponible no alcanza para ese importe.</p> : null}
      {query.resultado === "invalido" ? <p className="field-error" role="alert">Revisa el importe e inténtalo de nuevo.</p> : null}
      {query.resultado === "no-disponible" ? <p className="field-error" role="alert">La solicitud ya no está disponible para cancelar.</p> : null}
      {query.resultado === "error" ? <p className="field-error" role="alert">No se pudo actualizar la cartera. Inténtalo de nuevo.</p> : null}
      {query.cartera === "verificacion" ? <p className="field-error" role="alert">Necesitas correo confirmado e identidad aprobada para solicitar un retiro.</p> : null}
      {walletResult.error ? <p className="field-error" role="alert">No se pudo cargar tu cartera.</p> : null}

      <div className="seller-wallet__balances" aria-label="Saldo de cartera">
        <article className="seller-wallet__balance seller-wallet__balance--available">
          <span>Disponible</span>
          <strong>{formatWalletMxn(availableMxnMinor)}</strong>
        </article>
        <article className="seller-wallet__balance">
          <span>En solicitudes pendientes</span>
          <strong>{formatWalletMxn(wallet?.pendingTransferMxnMinor ?? "0")}</strong>
        </article>
      </div>

      <p className="privacy-notice seller-wallet__notice">
        La cartera es un registro interno. Paradise no envía transferencias ni solicita datos bancarios; una solicitud solo reserva el saldo hasta que se cancele o se habilite un método de retiro.
      </p>

      {canRequestTransfer ? (
        <section className="seller-wallet__request" aria-labelledby="wallet-request-title">
          <div>
            <h2 id="wallet-request-title">Solicitar retiro</h2>
            <p>La solicitud no envía dinero. Puedes cancelarla mientras siga pendiente.</p>
          </div>
          <form action={requestSellerWalletTransferAction} className="seller-wallet__form">
            <input name="clientRequestId" type="hidden" value={randomUUID()} />
            <label className="form-field" htmlFor="wallet-transfer-amount">
              <span>Importe (MXN)</span>
              <input
                autoComplete="off"
                id="wallet-transfer-amount"
                inputMode="decimal"
                max={maxAmountMxn}
                min="0.01"
                name="amountMxn"
                pattern="[0-9]{1,10}(\\.[0-9]{1,2})?"
                placeholder="0.00"
                required
                step="0.01"
                type="number"
              />
            </label>
              <button className="button button--primary" disabled={!wallet || BigInt(wallet.availableMxnMinor) <= BigInt(0)} type="submit">Registrar solicitud</button>
          </form>
        </section>
      ) : (
        <section className="seller-wallet__request" aria-labelledby="wallet-verification-title">
          <h2 id="wallet-verification-title">Completa la verificación</h2>
          <p>Para solicitar un retiro necesitas una cuenta activa, correo confirmado e identidad aprobada.</p>
          <Link className="button button--secondary" href="/cuenta/verificacion">Revisar verificación</Link>
        </section>
      )}

      <section className="seller-wallet__section" aria-labelledby="wallet-requests-title">
        <h2 id="wallet-requests-title">Solicitudes de retiro</h2>
        {!wallet?.requests.length ? <p className="empty-state">Todavía no tienes solicitudes.</p> : (
          <ul className="seller-wallet__list">
            {wallet.requests.map((request) => (
              <li key={request.id}>
                <div>
                  <strong>{formatWalletMxn(request.amountMxnMinor)}</strong>
                  <span>{requestStatusLabels[request.status]} · {dateLabel(request.createdAt)}</span>
                </div>
                {request.status === "requested" ? (
                  <form action={cancelMySellerWalletTransferAction}>
                    <input name="transferRequestId" type="hidden" value={request.id} />
                    <button className="button button--secondary button--small" type="submit">Cancelar y devolver saldo</button>
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="seller-wallet__section" aria-labelledby="wallet-entries-title">
        <h2 id="wallet-entries-title">Movimientos</h2>
        {!wallet?.entries.length ? <p className="empty-state">Aquí aparecerán los movimientos de tu cartera.</p> : (
          <ul className="seller-wallet__list seller-wallet__list--entries">
            {wallet.entries.map((entry) => (
              <li key={entry.id}>
                <div>
                  <strong>{entry.itemTitle}</strong>
                  <span>{entryLabels[entry.entryType]} · {dateLabel(entry.createdAt)}</span>
                </div>
                <strong className={entry.direction === "credit" ? "seller-wallet__credit" : "seller-wallet__debit"}>
                  {entry.direction === "debit" ? "−" : "+"}{formatWalletMxn(entry.amountMxnMinor)}
                </strong>
              </li>
            ))}
          </ul>
        )}
      </section>
    </section>
  );
}
