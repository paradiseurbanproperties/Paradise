import Link from "next/link";
import { getPublicImpactSummary } from "@/features/sustainability/impact-repository";

export const metadata = { title: "Nuestro impacto", alternates: { canonical: "/impacto" } };

export default async function ImpactPage() {
  const summary = await getPublicImpactSummary();

  return (
    <main className="site-main impact-page" id="contenido">
      <header className="container impact-page__header">
        <h1 id="impact-title">Impacto de Paradise</h1>
        <p>Registramos operaciones y entregas confirmadas. Las cantidades de materiales provienen de lo declarado por sus participantes.</p>
      </header>

      {summary ? (
        <section aria-label="Conteos de Paradise" className="container impact-summary">
          <dl>
            <div><dt>Ventas circulares completadas</dt><dd>{summary.completedCircularTransactions}</dd></div>
            <div><dt>Artículos reutilizados</dt><dd>{summary.reusedListings}</dd></div>
            <div><dt>Artículos restaurados</dt><dd>{summary.restoredListings}</dd></div>
            <div><dt>Donaciones completadas</dt><dd>{summary.completedDonations}</dd></div>
            <div><dt>Escuelas beneficiadas</dt><dd>{summary.benefitedSchools}</dd></div>
            <div>
              <dt>Peso aproximado declarado</dt>
              <dd>{summary.reportedWeightGrams === null ? "No disponible" : `${summary.reportedWeightGrams} g`}</dd>
              <p>En {summary.reportedWeightItems} artículos</p>
            </div>
            <div>
              <dt>Residuos orgánicos declarados como aprovechados</dt>
              <dd>{summary.reportedOrganicWasteKg === null && summary.reportedOrganicWasteGrams === null
                ? "No disponible"
                : `${summary.reportedOrganicWasteKg ?? "0"} kg y ${summary.reportedOrganicWasteGrams ?? "0"} g reportados`}</dd>
              <p>Cantidad reportada por la institución al confirmar la recepción; se acumula en kg o g.</p>
            </div>
          </dl>
        </section>
      ) : (
        <p className="container impact-page__unavailable" role="status">Los conteos no están disponibles en este momento.</p>
      )}

      <div className="container impact-breakdowns">
        <section aria-labelledby="impact-category-title">
          <h2 id="impact-category-title">Ventas por categoría</h2>
          {summary?.byCategory.length ? (
            <div className="impact-table-scroll">
              <table className="impact-table">
                <caption className="sr-only">Ventas internas completadas por categoría</caption>
                <thead><tr><th scope="col">Categoría</th><th scope="col">Ventas completadas</th></tr></thead>
                <tbody>{summary.byCategory.map((item) => <tr key={item.category}><th scope="row">{item.category}</th><td>{item.completedCount}</td></tr>)}</tbody>
              </table>
            </div>
          ) : <p className="impact-empty">Aún no hay ventas completadas para mostrar.</p>}
        </section>
        <section aria-labelledby="impact-month-title">
          <h2 id="impact-month-title">Ventas por mes</h2>
          <p className="impact-breakdowns__note">Fechas agrupadas en UTC.</p>
          {summary?.byMonth.length ? (
            <div className="impact-table-scroll">
              <table className="impact-table">
                <caption className="sr-only">Ventas internas completadas por mes UTC</caption>
                <thead><tr><th scope="col">Mes</th><th scope="col">Ventas completadas</th></tr></thead>
                <tbody>{summary.byMonth.map((item) => <tr key={item.monthUtc}><th scope="row">{item.monthUtc}</th><td>{item.completedCount}</td></tr>)}</tbody>
              </table>
            </div>
          ) : <p className="impact-empty">Aún no hay meses con ventas completadas.</p>}
        </section>
      </div>

      <section aria-labelledby="impact-method-title" className="container impact-method">
        <div>
          <h2 id="impact-method-title">Cómo interpretar estos datos</h2>
          <p>Las donaciones se cuentan cuando la institución confirma la recepción. Para recursos orgánicos, la institución también declara cuánto aprovechó. Esa cantidad no es una medición independiente ni una estimación de residuos evitados. No publicamos CO₂, agua ahorrada u otros beneficios ambientales sin factores aprobados y una metodología aplicable.</p>
        </div>
        <div className="impact-method__actions">
          <Link className="button button--secondary" href="/publicaciones">Ver artículos disponibles</Link>
          <Link className="button button--primary" href="/donaciones">Ver donaciones</Link>
        </div>
      </section>
    </main>
  );
}
