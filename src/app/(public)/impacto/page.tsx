import Link from "next/link";
import { getPublicImpactSummary } from "@/features/sustainability/impact-repository";

export const metadata = { title: "Nuestro impacto", alternates: { canonical: "/impacto" } };

export default async function ImpactPage() {
  const summary = await getPublicImpactSummary();

  return (
    <main className="site-main" id="contenido">
      <section className="section container" aria-labelledby="impact-title">
        <p className="eyebrow">Paradise Circular</p>
        <h1 id="impact-title">Nuestro impacto</h1>
        <p>Estos conteos proceden de ventas internas completadas. Cada venta se cuenta una vez en el total de la plataforma.</p>
        {summary ? (
          <>
            <div className="principles-grid" aria-label="Conteos de la plataforma">
              <article className="principle-card"><h2>{summary.completedCircularTransactions}</h2><p>Ventas circulares completadas</p></article>
              <article className="principle-card"><h2>{summary.reusedListings}</h2><p>Artículos clasificados como reutilizados</p></article>
              <article className="principle-card"><h2>{summary.restoredListings}</h2><p>Artículos clasificados como restaurados</p></article>
              <article className="principle-card"><h2>{summary.reportedWeightGrams === null ? "No disponible" : `${summary.reportedWeightGrams} g`}</h2><p>Peso aproximado declarado en {summary.reportedWeightItems} artículos</p></article>
            </div>
            <h2>Por categoría</h2>
            {summary.byCategory.length ? (
              <ul>{summary.byCategory.map((item) => <li key={item.category}>{item.category}: {item.completedCount}</li>)}</ul>
            ) : <p>Aún no hay ventas completadas para mostrar.</p>}
            <h2>Por mes (UTC)</h2>
            {summary.byMonth.length ? (
              <ul>{summary.byMonth.map((item) => <li key={item.monthUtc}>{item.monthUtc}: {item.completedCount}</li>)}</ul>
            ) : <p>Aún no hay meses con ventas completadas.</p>}
          </>
        ) : <p role="status">Los conteos no están disponibles en este momento.</p>}
        <p>El peso lo declaran los vendedores y no equivale a residuos evitados. Las estimaciones de CO₂, agua y residuos no están disponibles hasta contar con factores aprobados y una metodología aplicable.</p>
        <Link href="/publicaciones">Explorar artículos</Link>
      </section>
    </main>
  );
}
