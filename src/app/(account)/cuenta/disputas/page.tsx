import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentIdentity } from "@/features/auth/dal";
import { getMyTransactionHistory } from "@/features/transactions/repository";
import { openTransactionDisputeAction } from "@/features/disputes/actions";
import { getMyDisputes } from "@/features/disputes/repository";
import { disputeReasonLabels } from "@/features/disputes/schema";

export const metadata = { title: "Mis disputas", robots: { index: false, follow: false } };

const eligibleStatuses = new Set(["paid", "awaiting_delivery", "delivered", "completed"]);

export default async function MyDisputesPage({ searchParams }: { searchParams: Promise<{ resultado?: string }> }) {
  const identity = await getCurrentIdentity();
  if (!identity) redirect("/iniciar-sesion?next=/cuenta/disputas");
  const [query, history, cases] = await Promise.all([
    searchParams,
    getMyTransactionHistory(identity.userId),
    getMyDisputes(),
  ]);
  const eligible = history.transactions.filter((transaction) => transaction.channel === "internal" && eligibleStatuses.has(transaction.status));

  return (
    <section className="account-card" aria-labelledby="disputes-title">
      <Link className="quiet-link" href="/cuenta">← Volver a mi cuenta</Link>
      <p className="eyebrow">Soporte comercial</p>
      <h1 id="disputes-title">Mis disputas</h1>
      <p>Un caso registra el problema para revisión. No cambia automáticamente el estado de la venta ni del pago simulado.</p>
      {query.resultado === "registrado" && <p role="status">Registramos el caso o encontramos uno abierto para esa operación.</p>}
      {query.resultado === "invalido" && <p role="alert">Revisa la operación, el motivo y la descripción.</p>}
      {query.resultado === "no-disponible" && <p role="alert">Esta operación no admite una disputa desde tu cuenta.</p>}
      {query.resultado === "error" && <p role="alert">No se pudo registrar el caso. Inténtalo de nuevo.</p>}
      {(history.error || cases.error) && <p role="alert">Algunos datos de tus operaciones no están disponibles.</p>}
      <h2>Abrir un caso</h2>
      {eligible.length === 0 ? <p>No tienes operaciones elegibles en tu historial reciente.</p> : (
        <form action={openTransactionDisputeAction} className="auth-form">
          <label className="form-field" htmlFor="dispute-transaction"><span>Operación</span>
            <select id="dispute-transaction" name="transactionId" required>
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
      <h2>Casos de mis operaciones</h2>
      {cases.disputes.length === 0 ? <p>Aún no hay disputas en tus operaciones.</p> : (
        <ul className="listing-report-list">
          {cases.disputes.map((item) => <li className="listing-report-card" key={item.disputeId}>
            <strong>{disputeReasonLabels[item.reasonCode]}</strong>
            <p>{item.details}</p>
            <p>Estado: {item.status === "open" ? "Abierto" : item.status === "resolved" ? "Resuelto" : "Cerrado"}</p>
          </li>)}
        </ul>
      )}
    </section>
  );
}
