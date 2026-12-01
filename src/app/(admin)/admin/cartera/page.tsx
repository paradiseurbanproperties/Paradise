import Link from "next/link";
import { redirect } from "next/navigation";
import { rejectSellerWalletTransferAction } from "@/features/wallet/actions";
import { getAdminSellerWalletTransferRequests } from "@/features/wallet/repository";
import { formatMxn } from "@/features/search/presentation";

export const metadata = { title: "Solicitudes de retiro" };

function dateLabel(value: string) {
  return new Intl.DateTimeFormat("es-MX", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/Mexico_City",
  }).format(new Date(value));
}

export default async function AdminWalletPage({
  searchParams,
}: {
  searchParams: Promise<{ resultado?: string }>;
}) {
  const [query, result] = await Promise.all([searchParams, getAdminSellerWalletTransferRequests()]);
  if (!result.authorized) redirect("/iniciar-sesion?next=/admin/cartera");

  return (
    <section className="admin-dashboard" aria-labelledby="admin-wallet-title">
      <p className="eyebrow">Finanzas</p>
      <h1 id="admin-wallet-title">Solicitudes de retiro</h1>
      <p className="auth-card__intro">Estas solicitudes reservan saldo interno. No representan transferencias enviadas por Paradise.</p>
      {query.resultado === "cancelada" ? <p className="form-feedback form-feedback--success" role="status">Cancelamos la solicitud y devolvimos el saldo disponible al vendedor.</p> : null}
      {query.resultado === "no-disponible" ? <p className="field-error" role="alert">La solicitud ya no está disponible.</p> : null}
      {query.resultado === "invalido" || query.resultado === "error" ? <p className="field-error" role="alert">No se pudo actualizar la solicitud.</p> : null}
      {result.error ? <p className="field-error" role="alert">No se pudieron cargar las solicitudes pendientes.</p> : null}

      <section className="admin-dashboard-card seller-wallet-admin" aria-labelledby="admin-wallet-requests-title">
        <div className="admin-dashboard-card__heading">
          <div>
            <h2 id="admin-wallet-requests-title">Pendientes de revisión</h2>
            <p>Rechazar devuelve el importe al saldo disponible. No existe una acción para enviar dinero desde este panel.</p>
          </div>
          <Link className="button button--secondary" href="/admin/finanzas">Ver finanzas</Link>
        </div>
        {!result.requests.length ? <p className="empty-state">No hay solicitudes pendientes.</p> : (
          <ul className="seller-wallet__list">
            {result.requests.map((request) => (
              <li key={request.requestId}>
                <div>
                  <strong>{request.sellerName} · @{request.sellerUsername}</strong>
                  <span>{formatMxn(request.amountMxnMinor)} · {dateLabel(request.createdAt)}</span>
                </div>
                <form action={rejectSellerWalletTransferAction}>
                  <input name="transferRequestId" type="hidden" value={request.requestId} />
                  <button className="button button--secondary button--small" type="submit">Rechazar y devolver saldo</button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>
    </section>
  );
}
