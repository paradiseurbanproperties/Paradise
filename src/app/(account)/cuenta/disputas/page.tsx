import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentIdentity } from "@/features/auth/dal";
import { getMyTransactionHistory } from "@/features/transactions/repository";
import { openTransactionDisputeAction } from "@/features/disputes/actions";
import { getMyDisputes } from "@/features/disputes/repository";
import { disputeReasonLabels } from "@/features/disputes/schema";

export const metadata = { title: "Mis disputas", robots: { index: false, follow: false } };

const eligibleStatuses = new Set(["paid", "awaiting_delivery", "delivered"]);

export default async function MyDisputesPage({ searchParams }: { searchParams: Promise<{ resultado?: string; transaction?: string }> }) {
  const identity = await getCurrentIdentity();
  if (!identity) redirect("/iniciar-sesion?next=/cuenta/disputas");
  const [query, history, cases] = await Promise.all([
    searchParams,
    getMyTransactionHistory(identity.userId),
    getMyDisputes(),
  ]);
  const openDisputes = new Set(cases.disputes.filter((dispute) => dispute.status === "open").map((dispute) => dispute.transactionId));
  const eligible = history.transactions.filter((transaction) =>
    transaction.isPurchase && transaction.channel === "internal" && eligibleStatuses.has(transaction.status)
    && !openDisputes.has(transaction.id));
  const selectedTransaction = query.transaction && eligible.some((transaction) => transaction.id === query.transaction)
    ? query.transaction : undefined;

  return (
    <section className="account-card" aria-labelledby="disputes-title">
      <Link className="quiet-link" href="/cuenta">← Volver a mi cuenta</Link>
      <p className="eyebrow">Soporte comercial</p>
      <h1 id="disputes-title">Reportar un problema</h1>
      <p>Al abrir una reclamación se bloquea la liberación del pago. Un administrador revisará el caso y decidirá el siguiente paso.</p>
      {query.resultado === "registrado" && <p role="status">Registramos el caso o encontramos uno abierto para esa operación.</p>}
      {query.resultado === "invalido" && <p role="alert">Revisa la operación, el motivo y la descripción.</p>}
      {query.resultado === "no-disponible" && <p role="alert">Esta operación no admite una disputa desde tu cuenta.</p>}
      {query.resultado === "error" && <p role="alert">No se pudo registrar el caso. Inténtalo de nuevo.</p>}
      {(history.error || cases.error) && <p role="alert">Algunos datos de tus operaciones no están disponibles.</p>}
      <h2>Compras activas</h2>
      {eligible.length === 0 ? <p>No tienes operaciones elegibles en tu historial reciente.</p> : (
        <form action={openTransactionDisputeAction} className="auth-form">
          <label className="form-field" htmlFor="dispute-transaction"><span>Operación</span>
            <select defaultValue={selectedTransaction} id="dispute-transaction" name="transactionId" required>
              {eligible.map((transaction) => <option key={transaction.id} value={transaction.id}>{transaction.itemTitle}</option>)}
            </select>
          </label>
          <label className="form-field" htmlFor="dispute-reason"><span>Motivo</span>
            <select id="dispute-reason" name="reasonCode" required>
              {Object.entries(disputeReasonLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="form-field" htmlFor="dispute-details"><span>Describe el problema</span>
            <textarea id="dispute-details" name="details" minLength={20} maxLength={1000} required rows={5} />
          </label>
          <button className="button button--primary" type="submit">Registrar disputa</button>
        </form>
      )}
      <h2>Reclamaciones de mis operaciones</h2>
      {cases.disputes.length === 0 ? <p>Aún no hay disputas en tus operaciones.</p> : (
        <ul className="listing-report-list">
          {cases.disputes.map((item) => <li className="listing-report-card" key={item.disputeId}>
            <strong>{disputeReasonLabels[item.reasonCode]}</strong>
            <p>{item.details}</p>
            <p>Estado: {item.status === "open" ? "Abierta · fondos retenidos" : item.status === "resolved" ? "Resuelta" : "Cerrada"}</p>
            {item.resolutionCode === "payment_released_to_seller" ? <p>Decisión: pago liberado al vendedor.</p> : null}
            {item.resolutionCode === "refunded_to_buyer" ? <p>Decisión: reembolso al comprador.</p> : null}
          </li>)}
        </ul>
      )}
    </section>
  );
}
