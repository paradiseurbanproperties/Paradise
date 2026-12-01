import { notFound } from "next/navigation";
import { platformTimeZone } from "@/config/locale";
import { reviewListingReportAction } from "@/features/listings/report-actions";
import { listingReportReasons, listingReportResolutions } from "@/features/listings/report-schemas";
import { getOpenListingReportsForModeration } from "@/features/listings/report-repository";
import { getOpenConversationReportsForModeration } from "@/features/messaging/report-admin-repository";
import { moderateConversationReportAction } from "@/features/messaging/report-admin-actions";

export const metadata = { title: "Reportes de la comunidad" };

export default async function ListingReportsAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ review?: string; conversationReview?: string }>;
}) {
  const query = await searchParams;
  const [result, conversationResult] = await Promise.all([
    getOpenListingReportsForModeration(),
    getOpenConversationReportsForModeration(),
  ]);
  if (!result.authorized) notFound();

  return (
    <section aria-labelledby="listing-reports-title" className="admin-listing-reports">
      <p className="eyebrow">Administración · MFA AAL2</p>
      <h1 id="listing-reports-title">Reportes de la comunidad.</h1>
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

      <section aria-labelledby="conversation-reports-title" className="conversation-report-section">
        <h2 id="conversation-reports-title">Reportes de mensajes y conversaciones</h2>
        <p className="field-hint">Solo se muestra el mensaje señalado y la información necesaria para revisar el caso. Los reportes propios no aparecen en la cola.</p>
        {query.conversationReview === "saved" && <p className="form-feedback form-feedback--success" role="status">La decisión del reporte quedó registrada.</p>}
        {query.conversationReview === "stale" && <p className="privacy-notice" role="status">El reporte ya fue atendido o ya no está disponible. Actualiza la cola.</p>}
        {query.conversationReview === "invalid" || query.conversationReview === "error" ? <p className="field-error" role="alert">No se pudo guardar la decisión. Actualiza la cola e inténtalo de nuevo.</p> : null}
        {conversationResult.error ? <p className="field-error" role="alert">No se pudo cargar la cola de reportes de mensajes.</p> : null}
        {!conversationResult.error && conversationResult.reports.length === 0 ? <p className="empty-state">No hay reportes de mensajes pendientes.</p> : null}
        <ol className="conversation-report-queue">
          {conversationResult.reports.map((report) => (
            <li className="conversation-report-card" key={report.report_id}>
              <header>
                <div>
                  <p className="eyebrow">{conversationReportReasons[report.reason_code] ?? "Otro motivo"}</p>
                  <h3>{report.listing_title ? `Conversación sobre ${report.listing_title}` : "Reporte de conversación"}</h3>
                </div>
                <time dateTime={report.created_at}>{new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short", timeZone: platformTimeZone }).format(new Date(report.created_at))}</time>
              </header>
              <dl className="listing-report-facts">
                <div><dt>Reportó</dt><dd>@{report.reporter_username}</dd></div>
                <div><dt>Cuenta reportada</dt><dd>@{report.reported_username}</dd></div>
              </dl>
              {report.message_body ? <blockquote className="conversation-report-card__message"><strong>Mensaje señalado</strong><p>{report.message_body}</p></blockquote> : <p className="field-hint">No se señaló un mensaje específico.</p>}
              {report.details ? <p className="listing-report-details">{report.details}</p> : <p className="field-hint">Sin detalles adicionales.</p>}
              <form action={moderateConversationReportAction} className="conversation-report-card__actions">
                <input name="reportId" type="hidden" value={report.report_id} />
                <label className="form-field" htmlFor={`conversation-resolution-${report.report_id}`}>
                  <span>Decisión</span>
                  <select defaultValue="dismissed" id={`conversation-resolution-${report.report_id}`} name="resolutionCode">
                    <option value="action_taken">Tomar medidas</option>
                    <option value="reviewed">Dar seguimiento</option>
                    <option value="dismissed">Cerrar sin sanción</option>
                  </select>
                </label>
                <button className="button button--primary" type="submit">Guardar decisión</button>
              </form>
            </li>
          ))}
        </ol>
      </section>
    </section>
  );
}

const conversationReportReasons: Record<string, string> = {
  spam: "Spam o mensajes repetidos",
  harassment: "Acoso o lenguaje ofensivo",
  scam: "Fraude o intento de estafa",
  unsafe_item: "Riesgo relacionado con el artículo",
  privacy: "Exposición de datos personales",
  other: "Otro motivo",
};
