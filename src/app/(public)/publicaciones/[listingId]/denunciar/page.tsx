import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { createListingReportAction } from "@/features/listings/report-actions";
import { listingReportReasonCodes, listingReportReasons } from "@/features/listings/report-schemas";
import { getListingForReport } from "@/features/listings/report-repository";

export const metadata = {
  title: "Denunciar una publicación",
  robots: { index: false, follow: false },
};

export default async function ReportListingPage({
  params,
}: {
  params: Promise<{ listingId: string }>;
}) {
  const { listingId } = await params;
  const parsedListingId = z.string().uuid().safeParse(listingId);
  if (!parsedListingId.success) notFound();

  const result = await getListingForReport(parsedListingId.data);
  if (!result.authorized) redirect(`/iniciar-sesion?next=/publicaciones/${parsedListingId.data}/denunciar`);
  if (result.error) {
    return <section className="auth-card"><h1>No pudimos consultar la publicación.</h1><p>Intenta de nuevo más tarde.</p></section>;
  }
  if (!result.listing) notFound();

  return (
    <section aria-labelledby="listing-report-title" className="auth-card listing-report-form-card">
      <p className="eyebrow">Seguridad de la comunidad</p>
      <h1 id="listing-report-title">Denunciar publicación.</h1>
      <article className="listing-report-target">
        <h2>{result.listing.title}</h2>
        <p>{[result.listing.municipality, result.listing.state].filter(Boolean).join(", ") || "Ubicación no indicada"}</p>
      </article>
      {result.listing.seller_id === result.userId ? (
        <>
          <p className="privacy-notice">No puedes denunciar una publicación de tu propia cuenta.</p>
          <Link className="quiet-link" href="/cuenta/publicaciones">Volver a mis publicaciones</Link>
        </>
      ) : (
        <>
          <p className="auth-card__intro">El equipo de moderación revisará el caso. El vendedor no verá quién envió el reporte ni el texto que escribas aquí.</p>
          <p className="field-hint">No incluyas contraseñas, datos bancarios, documentos ni información personal de terceros.</p>
          <form action={createListingReportAction} className="auth-form">
            <input name="listingId" type="hidden" value={result.listing.id} />
            <label className="form-field" htmlFor="reportReason">
              <span>Motivo</span>
              <select id="reportReason" name="reasonCode" required>
                {listingReportReasonCodes.map((code) => <option key={code} value={code}>{listingReportReasons[code]}</option>)}
              </select>
            </label>
            <label className="form-field" htmlFor="reportDetails">
              <span>Detalles <span className="field-hint">(máximo 1,200 caracteres; opcional salvo “Otro motivo”)</span></span>
              <textarea id="reportDetails" maxLength={1200} name="details" rows={5} />
            </label>
            <button className="button button--primary" type="submit">Enviar denuncia</button>
          </form>
          <Link className="quiet-link" href="/">Volver al inicio</Link>
        </>
      )}
    </section>
  );
}
