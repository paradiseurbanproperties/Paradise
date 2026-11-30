import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentIdentity } from "@/features/auth/dal";
import { getMyTransactionHistory } from "@/features/transactions/repository";
import { platformTimeZone } from "@/config/locale";

export const metadata = { title: "Mis compras y ventas" };

const statusLabels: Record<string, string> = {
  pending_payment: "Pendiente de pago",
  paid: "Pago simulado registrado",
  awaiting_delivery: "Pendiente de entrega",
  delivered: "Entrega confirmada",
  completed: "Compra completada",
  cancelled: "Cancelada",
  disputed: "En disputa",
  refunded: "Reembolso simulado",
  externally_closed: "Cierre externo declarado",
};

function operationDate(value: string) {
  return new Intl.DateTimeFormat("es-MX", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: platformTimeZone,
  }).format(new Date(value));
}

export default async function TransactionHistoryPage() {
  const identity = await getCurrentIdentity();
  if (!identity) redirect("/iniciar-sesion?next=/cuenta/operaciones");
  const result = await getMyTransactionHistory(identity.userId);
  const purchases = result.transactions.filter((transaction) => transaction.isPurchase);
  const sales = result.transactions.filter((transaction) => transaction.isSale);

  return (
    <section aria-labelledby="transaction-history-title" className="account-card account-card--wide transaction-history-page">
      <Link className="quiet-link" href="/cuenta">← Volver a mi cuenta</Link>
      <p className="eyebrow">Tu actividad privada</p>
      <h1 id="transaction-history-title">Mis compras y ventas</h1>
      <p className="auth-card__intro">Aquí solo aparecen operaciones en las que participaste. Los perfiles públicos muestran únicamente conteos de operaciones internas completadas.</p>
      {result.error ? <p className="field-error" role="alert">No se pudo cargar tu historial comercial.</p> : null}

      <section aria-labelledby="purchases-title" className="transaction-history-section">
        <h2 id="purchases-title">Mis compras</h2>
        {purchases.length === 0 ? <p className="empty-state">Todavía no tienes compras de Paradise.</p> : null}
        <ol className="transaction-history-list">
          {purchases.map((transaction) => (
            <li className="transaction-history-card" key={transaction.id}>
              <div><p className="eyebrow">{transaction.channel === "internal" ? "Operación Paradise" : "Operación externa"}</p><h3>{transaction.itemTitle}</h3></div>
              <dl>
                <div><dt>Estado</dt><dd>{statusLabels[transaction.status] ?? "Estado en revisión"}</dd></div>
                <div><dt>Importe acordado</dt><dd>{new Intl.NumberFormat("es-MX", { style: "currency", currency: transaction.currency }).format(transaction.price_mxn_minor / 100)}</dd></div>
                <div><dt>Fecha</dt><dd>{operationDate(transaction.created_at)}</dd></div>
              </dl>
              {transaction.conversation_id ? <Link className="quiet-link" href={`/cuenta/mensajes/${transaction.conversation_id}`}>{transaction.status === "completed" ? "Ver operación y opinión" : "Ver conversación"}</Link> : null}
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="sales-title" className="transaction-history-section">
        <h2 id="sales-title">Mis ventas</h2>
        {sales.length === 0 ? <p className="empty-state">Todavía no tienes ventas de Paradise.</p> : null}
        <ol className="transaction-history-list">
          {sales.map((transaction) => (
            <li className="transaction-history-card" key={transaction.id}>
              <div><p className="eyebrow">{transaction.channel === "internal" ? "Operación Paradise" : "Operación externa declarada"}</p><h3>{transaction.itemTitle}</h3></div>
              <dl>
                <div><dt>Estado</dt><dd>{statusLabels[transaction.status] ?? "Estado en revisión"}</dd></div>
                <div><dt>Importe acordado</dt><dd>{new Intl.NumberFormat("es-MX", { style: "currency", currency: transaction.currency }).format(transaction.price_mxn_minor / 100)}</dd></div>
                <div><dt>Fecha</dt><dd>{operationDate(transaction.created_at)}</dd></div>
              </dl>
              {transaction.conversation_id ? <Link className="quiet-link" href={`/cuenta/mensajes/${transaction.conversation_id}`}>Ver conversación</Link> : null}
            </li>
          ))}
        </ol>
      </section>
    </section>
  );
}
