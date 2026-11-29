import Link from "next/link";
import { redirect } from "next/navigation";
import { platformTimeZone } from "@/config/locale";
import { listingReportReasons, listingReportResolutions } from "@/features/listings/report-schemas";
import { getMyListingReports } from "@/features/listings/report-repository";

export const metadata = {
  title: "Mis reportes",
  robots: { index: false, follow: false },
};

const statusLabels: Record<string, string> = {
  open: "En revisión",
  action_taken: "Se tomó una medida",
  dismissed: "Cerrado sin retirar la publicación",
};

export default async function MyListingReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ report?: string }>;
}) {
  const query = await searchParams;
  const result = await getMyListingReports();
  if (!result.authorized) redirect("/iniciar-sesion?next=/cuenta/reportes");

  return (
    <section aria-labelledby="my-reports-title" className="account-card">
      <p className="eyebrow">Tu cuenta</p>
      <h1 id="my-reports-title">Mis reportes.</h1>
      <p className="auth-card__intro">Solo tú puedes consultar los reportes que enviaste. El contenido no se comparte con el vendedor.</p>
      {query.report === "submitted" && <p className="form-feedback form-feedback--success" role="status">Recibimos tu reporte y lo añadimos a la cola privada de revisión.</p>}
      {query.report === "duplicate" && <p className="privacy-notice" role="status">Ya tienes un reporte abierto sobre esta publicación.</p>}
      {query.report === "unavailable" && <p className="field-error" role="alert">No se pudo enviar. La publicación ya no está disponible o tu cuenta no puede realizar esta acción.</p>}
      {query.report === "invalid" && <p className="field-error" role="alert">Revisa los datos del reporte e inténtalo de nuevo.</p>}
      {query.report === "error" && <p className="field-error" role="alert">No se pudo enviar el reporte. Inténtalo más tarde.</p>}
      {result.error && <p className="field-error" role="alert">No se pudieron consultar tus reportes.</p>}
      {!result.error && result.reports.length === 0 && <p className="empty-state">Aún no has enviado reportes de publicaciones.</p>}
      <ol className="listing-report-list">
        {result.reports.map((report) => (
          <li className="listing-report-card" key={report.id}>
            <div className="listing-report-card__heading">
              <div>
                <h2>{report.listing_title_snapshot}</h2>
                <p className="field-hint">{listingReportReasons[report.reason_code as keyof typeof listingReportReasons] ?? "Reporte de publicación"}</p>
              </div>
              <span className={`report-status report-status--${report.status}`}>{statusLabels[report.status] ?? "Estado actualizado"}</span>
            </div>
            <p>{report.details || "Sin detalles adicionales."}</p>
            {report.resolution_code ? <p className="field-hint">Resolución: {listingReportResolutions[report.resolution_code as keyof typeof listingReportResolutions] ?? "Revisada"}</p> : null}
            <p className="field-hint">Enviado {new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeZone: platformTimeZone }).format(new Date(report.created_at))}</p>
          </li>
        ))}
      </ol>
      <Link className="quiet-link" href="/cuenta">Volver a mi cuenta</Link>
    </section>
  );
}
