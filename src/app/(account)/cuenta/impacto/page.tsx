import { redirect } from "next/navigation";
import { getMyImpactSummary } from "@/features/sustainability/impact-repository";

export const metadata = { title: "Mi impacto", robots: { index: false, follow: false } };

export default async function MyImpactPage() {
  const result = await getMyImpactSummary();
  if (!result.authenticated) redirect("/iniciar-sesion");

  return (
    <section className="account-card" aria-labelledby="my-impact-title">
      <p className="eyebrow">Actividad circular</p>
      <h1 id="my-impact-title">Mi impacto</h1>
      <p>Tu participación en ventas internas completadas. Una compra o venta se muestra una vez en tu cuenta.</p>
      {result.summary ? (
        <div className="account-status">
          <div><span className="status-label">Compras completadas</span><strong>{result.summary.completedPurchases}</strong></div>
          <div><span className="status-label">Ventas completadas</span><strong>{result.summary.completedSales}</strong></div>
          <div><span className="status-label">Reutilizados</span><strong>{result.summary.reusedTransactions}</strong></div>
          <div><span className="status-label">Restaurados</span><strong>{result.summary.restoredTransactions}</strong></div>
          <div><span className="status-label">Peso aproximado declarado</span><strong>{result.summary.reportedWeightGrams === null ? "No disponible" : `${result.summary.reportedWeightGrams} g`}</strong></div>
        </div>
      ) : <p role="status">Tus conteos no están disponibles en este momento.</p>}
      <p>El peso es declarado por vendedores en {result.summary?.reportedWeightItems ?? 0} artículos y se muestra como participación; la plataforma cuenta cada venta una sola vez. No equivale a residuos evitados. CO₂, agua y residuos: no disponibles sin factores aprobados.</p>
    </section>
  );
}
