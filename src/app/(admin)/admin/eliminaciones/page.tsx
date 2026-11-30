import Link from "next/link";
import { notFound } from "next/navigation";
import { getAdminDeletionQueue } from "@/features/privacy/admin-deletion-repository";
import { retryAccountClosureAction } from "@/features/privacy/admin-deletion-actions";

export const metadata = { title: "Solicitudes de eliminación" };

export default async function AdminDeletionQueuePage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const query = await searchParams;
  const page = Number(query.page ?? "1");
  if (!Number.isInteger(page) || page < 1 || page > 201) notFound();
  const result = await getAdminDeletionQueue(page);
  if (!result.authorized) notFound();
  const hasNextPage = result.queue ? BigInt(result.queue.total) > BigInt(page * 25) : false;

  return (
    <section aria-labelledby="deletion-queue-title" className="admin-users">
      <header className="admin-dashboard__header">
        <div>
          <p className="eyebrow">Administración · MFA AAL2</p>
          <h1 id="deletion-queue-title">Solicitudes de eliminación</h1>
          <p>Solicitudes pendientes para revisión. Esta página no borra cuentas ni datos.</p>
        </div>
      </header>
      {result.error || !result.queue ? <p role="alert">No se pudo consultar la cola.</p> : (
        <>
          <p>Solicitudes pendientes o en proceso: {result.queue.total}</p>
          {result.queue.items.length === 0 ? <p>No hay solicitudes para revisar en esta página.</p> : (
            <ul className="listing-report-list">
              {result.queue.items.map((item) => (
                <li className="listing-report-card" key={item.requestId}>
                  <h2>{item.displayName}</h2>
                  <p>Usuario: {item.username}</p>
                  <p>Solicitada: {new Intl.DateTimeFormat("es-MX", { dateStyle: "medium" }).format(new Date(item.requestedAt))}</p>
                  <p>Estado: {item.status === "processing" ? "Cierre en proceso" : "Pendiente de confirmación del titular"}</p>
                  {item.status === "processing" ? (
                    <form action={retryAccountClosureAction}>
                      <input name="requestId" type="hidden" value={item.requestId} />
                      <button className="button button--secondary" type="submit">Reintentar cierre</button>
                    </form>
                  ) : <Link href={`/admin/usuarios?q=${encodeURIComponent(item.username)}`}>Consultar cuenta</Link>}
                </li>
              ))}
            </ul>
          )}
          <nav aria-label="Páginas de solicitudes">
            {page > 1 && <Link href={`/admin/eliminaciones?page=${page - 1}`}>Anterior</Link>}
            {hasNextPage && <Link href={`/admin/eliminaciones?page=${page + 1}`}>Siguiente</Link>}
          </nav>
        </>
      )}
    </section>
  );
}
