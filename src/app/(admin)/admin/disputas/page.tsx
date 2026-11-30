import Link from "next/link";
import { notFound } from "next/navigation";
import { getAdminDisputeQueue } from "@/features/disputes/admin-repository";
import { resolveTransactionDisputeAction } from "@/features/disputes/admin-actions";
import { disputeResolutionLabels } from "@/features/disputes/admin-schema";
import { disputeReasonLabels } from "@/features/disputes/schema";

export const metadata = { title: "Disputas comerciales" };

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
      <h1 id="admin-disputes-title">Disputas comerciales</h1>
      <p>Revisa casos abiertos ajenos a tus propias operaciones. La decisión no cambia el pago ni el estado de la venta.</p>
      {query.resultado === "guardado" && <p role="status">Decisión registrada.</p>}
      {query.resultado === "no-disponible" && <p role="status">El caso ya cambió o no está disponible para tu cuenta.</p>}
      {(query.resultado === "invalido" || query.resultado === "error") && <p role="alert">No se pudo guardar la decisión.</p>}
      {result.error || !result.queue ? <p role="alert">No se pudo consultar la cola.</p> : <>
        <p>Casos abiertos disponibles: {result.queue.total}</p>
        {result.queue.items.length === 0 ? <p>No hay disputas abiertas en esta página.</p> : <ul className="listing-report-list">
          {result.queue.items.map((item) => <li className="listing-report-card" key={item.disputeId}>
            <h2>{item.itemTitle}</h2>
            <p>Motivo: {disputeReasonLabels[item.reasonCode]}</p>
            <p>{item.details}</p>
            <p>Abierta: {new Intl.DateTimeFormat("es-MX", { dateStyle: "medium" }).format(new Date(item.openedAt))}</p>
            <form action={resolveTransactionDisputeAction} className="auth-form">
              <input type="hidden" name="disputeId" value={item.disputeId} />
              <label className="form-field" htmlFor={`resolution-${item.disputeId}`}><span>Decisión</span>
                <select id={`resolution-${item.disputeId}`} name="resolutionCode" required>
                  {Object.entries(disputeResolutionLabels).map(([code, label]) => <option key={code} value={code}>{label}</option>)}
                </select>
              </label>
              <button className="button button--primary" type="submit">Guardar decisión</button>
            </form>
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
