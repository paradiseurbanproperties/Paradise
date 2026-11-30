import Link from "next/link";
import { notFound } from "next/navigation";
import { platformTimeZone } from "@/config/locale";
import { getAdminDashboardSummary } from "@/features/admin/dashboard-repository";
import { adminDashboardPeriodSchema } from "@/features/admin/dashboard-schema";

export const metadata = { title: "Resumen administrativo" };

function formatCount(value: string) {
  return groupDigits(value);
}

function formatMxnMinor(value: string) {
  const pesos = value.length > 2 ? value.slice(0, -2) : "0";
  const cents = value.length > 2 ? value.slice(-2) : value.padStart(2, "0");
  return `MXN $${groupDigits(pesos)}.${cents}`;
}

function formatRateBasisPoints(value: string | null) {
  if (value === null) return "No disponible";
  const padded = value.padStart(3, "0");
  return `${groupDigits(padded.slice(0, -2))}.${padded.slice(-2)}%`;
}

function groupDigits(value: string) {
  return value.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

function compareIntegerStrings(left: string, right: string) {
  if (left.length !== right.length) return left.length - right.length;
  return left.localeCompare(right);
}

function percentageOf(value: string, maximum: string) {
  if (value === "0" || maximum === "0") return 0;
  const valueHeadLength = Math.min(value.length, 15);
  const maxHeadLength = Math.min(maximum.length, 15);
  const valueHead = Number(value.slice(0, valueHeadLength));
  const maxHead = Number(maximum.slice(0, maxHeadLength));
  const exponent = (value.length - valueHeadLength) - (maximum.length - maxHeadLength);
  return Math.max(0, Math.min(100, Math.round((valueHead / maxHead) * (10 ** exponent) * 100)));
}

function dayLabel(day: string) {
  return new Intl.DateTimeFormat("es-MX", {
    day: "2-digit",
    month: "short",
    timeZone: platformTimeZone,
  }).format(new Date(`${day}T12:00:00Z`));
}

export default async function AdminDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ period?: string }>;
}) {
  const query = await searchParams;
  const periodResult = adminDashboardPeriodSchema.safeParse(query.period ?? "30");
  const periodDays = periodResult.success ? periodResult.data : 30;
  const result = await getAdminDashboardSummary(periodDays);
  if (!result.authorized) notFound();

  return (
    <section className="admin-dashboard" aria-labelledby="admin-dashboard-title">
      <header className="admin-dashboard__header">
        <div>
          <p className="eyebrow">Administración · MFA AAL2</p>
          <h1 id="admin-dashboard-title">Resumen de Paradise</h1>
          <p className="admin-dashboard__intro">Indicadores agregados de la operación. Las cantidades financieras de esta versión corresponden al simulador académico.</p>
        </div>
        <nav className="admin-periods" aria-label="Periodo de métricas">
          {[7, 30, 90].map((days) => (
            <Link
              aria-current={periodDays === days ? "page" : undefined}
              className={periodDays === days ? "admin-periods__link is-active" : "admin-periods__link"}
              href={`/admin?period=${days}`}
              key={days}
            >
              {days} días
            </Link>
          ))}
        </nav>
      </header>

      {result.error || !result.summary ? (
        <p className="privacy-notice" role="alert">No se pudo cargar el resumen administrativo. Actualiza la página; la información financiera no está disponible desde consultas directas del navegador.</p>
      ) : (
        <DashboardData summary={result.summary} />
      )}
    </section>
  );
}

function DashboardData({ summary }: { summary: NonNullable<Awaited<ReturnType<typeof getAdminDashboardSummary>>["summary"]> }) {
  const maxGross = summary.dailySales.reduce((largest, day) => {
    return compareIntegerStrings(day.grossMxnMinor, largest) > 0 ? day.grossMxnMinor : largest;
  }, "0");
  const activeCategories = summary.popularCategories.filter((category) => category.activeListings !== "0");

  return (
    <>
      <div className="admin-dashboard__generated">
        <span>Actualizado</span>
        <time dateTime={summary.generatedAt}>
          {new Intl.DateTimeFormat("es-MX", {
            dateStyle: "medium",
            timeStyle: "short",
            timeZone: platformTimeZone,
          }).format(new Date(summary.generatedAt))}
        </time>
      </div>

      <section aria-labelledby="admin-people-title" className="admin-dashboard__section">
        <h2 id="admin-people-title">Comunidad</h2>
        <div className="admin-metric-grid">
          <Metric label="Cuentas registradas" value={formatCount(summary.users.total)} />
          <Metric label="Cuentas activas" value={formatCount(summary.users.active)} />
          <Metric label="Identidades aprobadas" value={formatCount(summary.users.verified)} />
          <Metric label="Verificaciones pendientes" value={formatCount(summary.users.verificationPending)} detail="Requieren revisión administrativa" />
        </div>
      </section>

      <section aria-labelledby="admin-marketplace-title" className="admin-dashboard__section">
        <h2 id="admin-marketplace-title">Marketplace</h2>
        <div className="admin-metric-grid">
          <Metric label="Publicaciones activas" value={formatCount(summary.listings.active)} />
          <Metric label="En revisión" value={formatCount(summary.listings.pendingReview)} />
          <Metric label="Reservadas" value={formatCount(summary.listings.reserved)} />
          <Metric label="Vendidas" value={formatCount(summary.listings.sold)} />
          <Metric label="Ventas internas completadas" value={formatCount(summary.sales.completedInternal)} />
          <Metric label="Cierres externos declarados" value={formatCount(summary.sales.closedExternal)} detail="No representan pagos ni comisiones cobradas" />
          <Metric label={`Ventas completadas · ${summary.periodDays} días`} value={formatCount(summary.sales.periodCompletedInternal)} />
          <Metric label={`Volumen bruto · ${summary.periodDays} días`} value={formatMxnMinor(summary.sales.periodGrossMxnMinor)} detail="Ventas internas completadas; no es ingreso de Paradise" />
          <Metric
            label={`Ventas completadas / vistas de detalle · ${summary.periodDays} días`}
            value={summary.conversion.available ? formatRateBasisPoints(summary.conversion.rateBasisPoints) : "No disponible"}
            detail={summary.conversion.available
              ? `${formatCount(summary.conversion.viewRequests)} solicitudes de detalle; no representa personas únicas`
              : "No se pudo consultar la métrica"}
          />
        </div>
      </section>

      <section aria-labelledby="admin-sales-category-title" className="admin-dashboard__section">
        <h2 id="admin-sales-category-title">Ventas internas por categoría · {summary.periodDays} días</h2>
        {summary.sales.periodByCategory.length === 0 ? <p>No hay ventas completadas en el periodo.</p> : (
          <div className="admin-metric-grid">
            {summary.sales.periodByCategory.map((item) => <Metric
              key={item.category}
              label={item.category}
              value={`${formatCount(item.completedCount)} ventas`}
              detail={`Volumen bruto ${formatMxnMinor(item.grossMxnMinor)}`}
            />)}
          </div>
        )}
      </section>

      <section aria-labelledby="admin-finance-title" className="admin-dashboard__section">
        <div className="admin-dashboard__section-heading">
          <div>
            <h2 id="admin-finance-title">Finanzas simuladas</h2>
            <p>Estos importes no son ingresos recibidos ni dinero liquidado.</p>
          </div>
          <span className="admin-dashboard__simulation">Solo simulación</span>
        </div>
        <div className="admin-metric-grid admin-metric-grid--finance">
          <Metric label="Volumen bruto interno" value={formatMxnMinor(summary.sales.completedInternalGrossMxnMinor)} />
          <Metric label="Comisión simulada" value={formatMxnMinor(summary.simulatedFinance.commissionGeneratedMxnMinor)} detail={`${formatCount(summary.simulatedFinance.paymentSucceededCount)} pagos de prueba exitosos`} />
          <Metric label="Comisiones pendientes" value={formatMxnMinor(summary.simulatedFinance.commissionPendingMxnMinor)} />
          <Metric label="Comisiones revertidas" value={formatMxnMinor(summary.simulatedFinance.commissionReversedMxnMinor)} />
          <Metric label="Tasa configurada" value={summary.simulatedFinance.currentCommissionRateBps === null ? "No configurada" : `${(summary.simulatedFinance.currentCommissionRateBps / 100).toLocaleString("es-MX", { maximumFractionDigits: 2 })}%`} />
          <Metric label="Reembolsos simulados" value={formatCount(summary.simulatedFinance.paymentRefundedCount)} />
        </div>
      </section>

      <div className="admin-dashboard__lower-grid">
        <section aria-labelledby="admin-sales-chart-title" className="admin-dashboard-card">
          <div className="admin-dashboard-card__heading">
            <div>
              <h2 id="admin-sales-chart-title">Ventas completadas por día</h2>
              <p>Volumen bruto en MXN · {summary.periodDays} días</p>
            </div>
          </div>
          {maxGross !== "0" ? (
            <ol className="admin-sales-chart" aria-label={`Volumen bruto diario de los últimos ${summary.periodDays} días`}>
              {summary.dailySales.map((day) => {
                const width = percentageOf(day.grossMxnMinor, maxGross);
                return (
                  <li key={day.date}>
                    <span className="admin-sales-chart__date">{dayLabel(day.date)}</span>
                    <span aria-hidden="true" className="admin-sales-chart__track"><span style={{ width: `${width}%` }} /></span>
                    <span className="admin-sales-chart__amount">{formatMxnMinor(day.grossMxnMinor)}</span>
                  </li>
                );
              })}
            </ol>
          ) : <p className="empty-state">No hay ventas internas completadas en este periodo.</p>}
        </section>

        <section aria-labelledby="admin-category-title" className="admin-dashboard-card">
          <h2 id="admin-category-title">Categorías con publicaciones activas</h2>
          {activeCategories.length ? (
            <ul className="admin-category-list">
              {activeCategories.map((category) => (
                <li key={category.name}>
                  <span>{category.name}</span>
                  <strong>{formatCount(category.activeListings)}</strong>
                </li>
              ))}
            </ul>
          ) : <p className="empty-state">Aún no hay publicaciones activas por categoría.</p>}
        </section>
      </div>

      <section aria-labelledby="admin-reports-title" className="admin-dashboard__section admin-dashboard__section--reports">
        <h2 id="admin-reports-title">Moderación pendiente</h2>
        <div className="admin-metric-grid admin-metric-grid--two">
          <Metric label="Reportes de publicaciones" value={formatCount(summary.reports.openListings)} />
          <Metric label="Reportes de reseñas" value={formatCount(summary.reports.openReviews)} />
        </div>
      </section>
    </>
  );
}

function Metric({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <article className="admin-metric-card">
      <h3>{label}</h3>
      <p>{value}</p>
      {detail ? <span>{detail}</span> : null}
    </article>
  );
}
