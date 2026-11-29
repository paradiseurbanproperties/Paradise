import { notFound } from "next/navigation";
import { platformTimeZone } from "@/config/locale";
import { reviewListingReportAction } from "@/features/listings/report-actions";
import { listingReportReasons, listingReportResolutions } from "@/features/listings/report-schemas";
import { getOpenListingReportsForModeration } from "@/features/listings/report-repository";

export const metadata = { title: "Reportes de publicaciones" };

export default async function ListingReportsAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ review?: string }>;
}) {
  const query = await searchParams;
  const result = await getOpenListingReportsForModeration();
  if (!result.authorized) notFound();

  return (
    <section aria-labelledby="listing-reports-title" className="admin-listing-reports">
      <p className="eyebrow">Administración · MFA AAL2</p>
      <h1 id="listing-reports-title">Reportes de publicaciones.</h1>
      <p className="auth-card__intro">Los reportes y sus detalles son privados. Solo el equipo con MFA puede revisarlos; la identidad del reportante no se muestra al vendedor.</p>
      {query.review === "saved" && <p className="form-feedback form-feedback--success" role="status">La decisión quedó guardada en el historial del reporte.</p>}
      {query.review === "stale" && <p className="privacy-notice" role="status">La publicación cambió mientras se revisaba. Actualiza la cola antes de decidir.</p>}
      {query.review === "invalid" && <p className="field-error" role="alert">La decisión enviada no es válida.</p>}
      {query.review === "error" && <p className="field-error" role="alert">No se pudo guardar la decisión. Revisa si tienes un conflicto con este caso.</p>}
      {result.error && <p className="field-error" role="alert">No se pudo cargar la cola de reportes.</p>}
      {result.imagesError && <p className="privacy-notice" role="status">No se pudieron cargar algunas fotos adjuntas a los artículos.</p>}
      {!result.error && result.reports.length === 0 && <p className="empty-state">No hay reportes pendientes de revisión.</p>}
      <ol className="listing-report-queue">
        {result.reports.map((report) => (
          <li className="listing-report-card listing-report-card--admin" key={report.id}>
            <header className="listing-report-card__heading">
              <div>
                <p className="eyebrow">{report.categoryName ?? "Publicación"} · {report.listingStatus ?? "Ya no disponible"}</p>
                <h2>{report.listingTitle}</h2>
                {report.listingLocation ? <p className="field-hint">{report.listingLocation}</p> : null}
              </div>
              {report.listingPriceMinor !== null ? <p className="listing-review-price">{new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(report.listingPriceMinor / 100)}</p> : null}
            </header>
            {report.listingDescription ? <p>{report.listingDescription}</p> : <p className="field-hint">La publicación ya no está disponible; se conserva el título original del reporte.</p>}
            <dl className="listing-report-facts">
              <div><dt>Reportó</dt><dd>{report.reporterName}{report.reporterUsername ? ` · @${report.reporterUsername}` : ""}</dd></div>
              <div><dt>Motivo</dt><dd>{listingReportReasons[report.reasonCode as keyof typeof listingReportReasons] ?? "Otro motivo"}</dd></div>
              <div><dt>Fecha</dt><dd>{new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short", timeZone: platformTimeZone }).format(new Date(report.createdAt))}</dd></div>
            </dl>
            <p className="listing-report-details">{report.details || "El reportante no agregó detalles."}</p>
            {report.images.length ? (
              <ul className="listing-review-images" aria-label={`Fotos de ${report.listingTitle}`}>
                {report.images.map((image, index) => image.signedUrl ? (
                  <li key={image.id}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- URL firmada temporal, excluida del optimizador. */}
                    <img alt={image.altText || `Foto ${index + 1} de ${report.listingTitle}`} height={image.height} src={image.signedUrl} width={image.width} />
                  </li>
                ) : null)}
              </ul>
            ) : null}
            <div className="listing-report-actions">
              {report.listingStatus === "active" ? (
                <form action={reviewListingReportAction}>
                  <input name="reportId" type="hidden" value={report.id} />
                  <input name="resolutionCode" type="hidden" value="listing_removed" />
                  <button className="button button--primary" type="submit">Retirar publicación</button>
                </form>
              ) : null}
              <form action={reviewListingReportAction}>
                <input name="reportId" type="hidden" value={report.id} />
                <label className="form-field" htmlFor={`resolution-${report.id}`}>
                  <span>Resolución</span>
                  <select defaultValue={report.listingStatus === "active" ? "no_violation" : "already_unavailable"} id={`resolution-${report.id}`} name="resolutionCode">
                    <option value="no_violation">{listingReportResolutions.no_violation}</option>
                    <option value="already_unavailable" disabled={report.listingStatus === "active"}>{listingReportResolutions.already_unavailable}</option>
                  </select>
                </label>
                <button className="button button--secondary" type="submit">Cerrar reporte</button>
              </form>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
