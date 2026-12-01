import Link from "next/link";
import { notFound } from "next/navigation";
import { getAdminDisputeQueue } from "@/features/disputes/admin-repository";
import { settleProtectedPurchaseDisputeAction } from "@/features/disputes/admin-actions";
import { disputeReasonLabels } from "@/features/disputes/schema";

export const metadata = { title: "Transacciones y reclamaciones" };

export default async function AdminDisputesPage({ searchParams }: { searchParams: Promise<{ page?: string; resultado?: string }> }) {
  const query = await searchParams;
  const page = Number(query.page ?? "1");
  if (!Number.isInteger(page) || page < 1 || page > 201) notFound();
  const result = await getAdminDisputeQueue(page);
  if (!result.authorized) notFound();
  const hasNextPage = result.queue ? BigInt(result.queue.total) > BigInt(page * 25) : false;

  return (
    <section className="admin-users" aria-labelledby="admin-disputes-title">
      <p className="eyebrow">Administración · MFA AAL2</p>
      <h1 id="admin-disputes-title">Transacciones y reclamaciones</h1>
      <p>Revisa el artículo, su importe y el motivo. Las decisiones actualizan el estado de la operación; Paradise no realiza transferencias ni cargos.</p>
      <p><Link className="quiet-link" href="/admin/finanzas">Consultar resumen financiero</Link></p>
      {query.resultado === "liberado" && <p role="status">La operación quedó completada.</p>}
      {query.resultado === "reembolsado" && <p role="status">La operación quedó reembolsada al comprador.</p>}
      {query.resultado === "no-disponible" && <p role="status">El caso ya cambió o no está disponible para tu cuenta.</p>}
      {(query.resultado === "invalido" || query.resultado === "error") && <p role="alert">No se pudo guardar la decisión.</p>}
      {result.error || !result.queue ? <p role="alert">No se pudo consultar la cola.</p> : <>
        <p>Casos abiertos disponibles: {result.queue.total}</p>
        {result.queue.items.length === 0 ? <p>No hay disputas abiertas en esta página.</p> : <ul className="listing-report-list">
          {result.queue.items.map((item) => <li className="listing-report-card" key={item.disputeId}>
            <h2>{item.itemTitle}</h2>
            <p>Motivo: {disputeReasonLabels[item.reasonCode]}</p>
            <p>{item.details}</p>
            <p>Importe: {new Intl.NumberFormat("es-MX", { style: "currency", currency: item.currency }).format(item.amountMxnMinor / 100)}</p>
            <p>Estado de la operación: {item.transactionStatus === "delivered" ? "Fondos retenidos · entrega reportada" : "Fondos retenidos"}</p>
            <p>Abierta: {new Intl.DateTimeFormat("es-MX", { dateStyle: "medium" }).format(new Date(item.openedAt))}</p>
            {result.canResolve ? <div className="admin-dispute-actions">
              <form action={settleProtectedPurchaseDisputeAction}>
                <input type="hidden" name="disputeId" value={item.disputeId} />
                <input type="hidden" name="decision" value="release" />
                <button className="button button--primary" type="submit">Liberar pago al vendedor</button>
              </form>
              <form action={settleProtectedPurchaseDisputeAction}>
                <input type="hidden" name="disputeId" value={item.disputeId} />
                <input type="hidden" name="decision" value="refund" />
                <button className="button button--secondary" type="submit">Reembolsar al comprador</button>
              </form>
            </div> : <p>La resolución requiere una cuenta administradora con MFA AAL2.</p>}
          </li>)}
        </ul>}
        <nav aria-label="Páginas de disputas">
          {page > 1 && <Link href={`/admin/disputas?page=${page - 1}`}>Anterior</Link>}
          {hasNextPage && <Link href={`/admin/disputas?page=${page + 1}`}>Siguiente</Link>}
        </nav>
      </>}
    </section>
  );
}
