import { notFound } from "next/navigation";
import Link from "next/link";
import { platformTimeZone } from "@/config/locale";
import { moderateTransactionReviewAction } from "@/features/reviews/actions";
import { getOpenReviewReportsForModeration } from "@/features/reviews/repository";
import { reviewReportReasons, reviewResolutionCodes, reviewResolutionLabels } from "@/features/reviews/schemas";

export const metadata = { title: "Reportes de reseñas" };

export default async function ReviewReportsAdminPage({ searchParams }: { searchParams: Promise<{ review?: string }> }) {
  const query = await searchParams;
  const result = await getOpenReviewReportsForModeration();
  if (!result.authorized) notFound();

  return (
    <section aria-labelledby="review-reports-title" className="admin-review-reports">
      <p className="eyebrow">Administración · MFA AAL2</p>
      <h1 id="review-reports-title">Reportes de reseñas</h1>
      <p className="auth-card__intro">Se muestran los casos para los que tu cuenta no tiene conflicto. Las decisiones se registran en una auditoría append-only; no se incluye información privada de conversaciones ni de transacciones.</p>
      {query.review === "saved" ? <p className="form-feedback form-feedback--success" role="status">La decisión quedó registrada.</p> : null}
      {query.review === "stale" || query.review === "unavailable" ? <p className="privacy-notice" role="status">El reporte ya cambió o no está disponible para esta cuenta.</p> : null}
      {query.review === "invalid" || query.review === "error" ? <p className="field-error" role="alert">No se pudo guardar la resolución. Actualiza la cola e inténtalo de nuevo.</p> : null}
      {result.error ? <p className="field-error" role="alert">No se pudo cargar la cola de reportes.</p> : null}
      {!result.error && result.reports.length === 0 ? <p className="empty-state">No hay reportes abiertos disponibles para revisión.</p> : null}
      <ol className="review-report-queue">
        {result.reports.map((report) => (
          <li className="review-report-card" key={report.id}>
            <header className="review-report-card__header">
              <div>
                <p className="eyebrow">{reviewReportReasons[report.reasonCode as keyof typeof reviewReportReasons] ?? "Otro motivo"}</p>
                <h2>{report.review ? `Opinión de ${report.review.reviewer_display_name}` : "Opinión no disponible"}</h2>
              </div>
              <time dateTime={report.createdAt}>{new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short", timeZone: platformTimeZone }).format(new Date(report.createdAt))}</time>
            </header>
            {report.details ? <p className="review-report-card__details">{report.details}</p> : <p className="field-hint">El reporte no incluye detalles adicionales.</p>}
            {report.review ? (
              <blockquote className="review-report-card__quote">
                <span aria-label={`${report.review.rating} de 5 estrellas`}>{"★".repeat(report.review.rating)}{"☆".repeat(5 - report.review.rating)}</span>
                <p>{report.review.comment}</p>
                <footer><Link href={`/perfil/${report.review.subject_username}`}>Perfil de @{report.review.subject_username}</Link> · reseña como {report.review.reviewed_as === "seller" ? "vendedor" : "comprador"}</footer>
              </blockquote>
            ) : null}
            <form action={moderateTransactionReviewAction} className="review-report-resolution">
              <input name="reportId" type="hidden" value={report.id} />
              <label className="form-field" htmlFor={`review-resolution-${report.id}`}>
                <span>Resolución</span>
                <select defaultValue={report.review ? "no_violation" : "already_hidden"} id={`review-resolution-${report.id}`} name="resolutionCode">
                  {reviewResolutionCodes.map((code) => <option key={code} value={code} disabled={report.review ? code === "already_hidden" : code !== "already_hidden"}>{reviewResolutionLabels[code]}</option>)}
                </select>
              </label>
              <button className="button button--primary" type="submit">Guardar decisión</button>
            </form>
          </li>
        ))}
      </ol>
    </section>
  );
}
