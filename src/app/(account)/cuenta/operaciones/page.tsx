import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentIdentity } from "@/features/auth/dal";
import { getMyTransactionHistory } from "@/features/transactions/repository";
import { getMyDisputes } from "@/features/disputes/repository";
import { completeMarketTransactionAction, retryProtectedPurchaseAction } from "@/features/payments/actions";
import { platformTimeZone } from "@/config/locale";

export const metadata = { title: "Mis compras y ventas" };

const statusLabels: Record<string, string> = {
  pending_payment: "Pendiente de pago",
  paid: "Fondos retenidos",
  awaiting_delivery: "Fondos retenidos · coordina la entrega",
  delivered: "Entrega reportada · fondos retenidos",
  completed: "Pago liberado",
  cancelled: "Cancelada",
  disputed: "En disputa",
  refunded: "Reembolsado al comprador",
  externally_closed: "Cierre externo declarado",
};

function operationDate(value: string) {
  return new Intl.DateTimeFormat("es-MX", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: platformTimeZone,
  }).format(new Date(value));
}

export default async function TransactionHistoryPage({ searchParams }: { searchParams: Promise<{ compra?: string; operacion?: string }> }) {
  const identity = await getCurrentIdentity();
  if (!identity) redirect("/iniciar-sesion?next=/cuenta/operaciones");
  const [query, result, disputeResult] = await Promise.all([
    searchParams,
    getMyTransactionHistory(identity.userId),
    getMyDisputes(),
  ]);
  const purchases = result.transactions.filter((transaction) => transaction.isPurchase);
  const sales = result.transactions.filter((transaction) => transaction.isSale);
  const activeDisputeByTransaction = new Map(disputeResult.disputes.filter((dispute) => dispute.status === "open").map((dispute) => [dispute.transactionId, dispute]));

  return (
    <section aria-labelledby="transaction-history-title" className="account-card account-card--wide transaction-history-page">
      <Link className="quiet-link" href="/cuenta">← Volver a mi cuenta</Link>
      <p className="eyebrow">Tu actividad privada</p>
      <h1 id="transaction-history-title">Mis compras y ventas</h1>
      <p className="auth-card__intro">Aquí solo aparecen operaciones en las que participaste. Paradise no procesa cargos ni transferencias.</p>
      {query.compra === "retenida" && <p className="form-feedback form-feedback--success" role="status">Compra registrada. Los fondos quedan retenidos hasta que confirmes la recepción o se resuelva una reclamación.</p>}
      {query.compra === "pendiente" && <p className="field-error" role="alert">La operación está reservada, pero no se pudo completar el registro. Puedes reintentarlo desde esta página.</p>}
      {query.operacion === "completada" && <p className="form-feedback form-feedback--success" role="status">Recepción confirmada. La venta quedó completada.</p>}
      {(result.error || disputeResult.error) ? <p className="field-error" role="alert">No se pudo cargar todo tu historial comercial.</p> : null}

      <section aria-labelledby="purchases-title" className="transaction-history-section">
        <h2 id="purchases-title">Mis compras</h2>
        {purchases.length === 0 ? <p className="empty-state">Todavía no tienes compras de Paradise.</p> : null}
        <ol className="transaction-history-list">
          {purchases.map((transaction) => (
            <li className="transaction-history-card" key={transaction.id}>
              <div><p className="eyebrow">{transaction.channel === "internal" ? "Operación Paradise" : "Operación externa"}</p><h3>{transaction.itemTitle}</h3></div>
              <dl>
                <div><dt>Estado</dt><dd>{activeDisputeByTransaction.has(transaction.id) ? "Reclamación abierta · fondos retenidos" : statusLabels[transaction.status] ?? "Estado en revisión"}</dd></div>
                <div><dt>Importe acordado</dt><dd>{new Intl.NumberFormat("es-MX", { style: "currency", currency: transaction.currency }).format(transaction.price_mxn_minor / 100)}</dd></div>
                <div><dt>Fecha</dt><dd>{operationDate(transaction.created_at)}</dd></div>
              </dl>
              {transaction.status === "pending_payment" && transaction.client_request_id ? <form action={retryProtectedPurchaseAction}>
                <input name="transactionId" type="hidden" value={transaction.id} />
                <button className="button button--primary button--small" type="submit">Continuar compra protegida</button>
              </form> : null}
              {transaction.status === "delivered" && !activeDisputeByTransaction.has(transaction.id) ? <form action={completeMarketTransactionAction}>
                <input name="transactionId" type="hidden" value={transaction.id} />
                <input name="returnTo" type="hidden" value="history" />
                <button className="button button--primary button--small" type="submit">Confirmar recepción y liberar pago</button>
              </form> : null}
              {(["paid", "awaiting_delivery", "delivered"].includes(transaction.status) && !activeDisputeByTransaction.has(transaction.id)) ? <Link className="button button--secondary button--small" href={`/cuenta/disputas?transaction=${transaction.id}`}>Reportar problema</Link> : null}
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
                <div><dt>Estado</dt><dd>{activeDisputeByTransaction.has(transaction.id) ? "Reclamación abierta · fondos retenidos" : statusLabels[transaction.status] ?? "Estado en revisión"}</dd></div>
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
