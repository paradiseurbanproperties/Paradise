import Link from "next/link";
import { setAdminCommissionRateAction } from "@/features/admin/finance-actions";
import {
  financeChannelLabels,
  financeStatusLabels,
  type AdminFinanceFilters,
  type AdminFinanceReport,
} from "@/features/admin/finance-schema";
import { platformTimeZone } from "@/config/locale";

const commissionStatusLabels = {
  pending: "Pendiente",
  simulated: "Registrada",
  cancelled: "Cancelada",
  reversed: "Revertida",
} as const;

const paymentStatusLabels = {
  pending: "Pendiente",
  succeeded: "Fondos retenidos",
  failed: "No registrado",
  cancelled: "Cancelado",
  refunded: "Reembolso registrado",
} as const;

function groupDigits(value: string) {
  return value.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

function formatMxnMinor(value: string) {
  const negative = value.startsWith("-");
  const digits = negative ? value.slice(1) : value;
  const normalized = digits.padStart(3, "0");
  const pesos = normalized.slice(0, -2);
  const cents = normalized.slice(-2);
  return `${negative && digits !== "0" ? "−" : ""}MXN $${groupDigits(pesos)}.${cents}`;
}

function formatRateBps(value: number | null) {
  if (value === null) return "No configurada";
  return `${(value / 100).toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("es-MX", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: platformTimeZone,
  }).format(new Date(value));
}

function queryString(filters: AdminFinanceFilters, page?: number) {
  const params = new URLSearchParams({ from: filters.from, to: filters.to });
  if (filters.status) params.set("status", filters.status);
  if (filters.channel) params.set("channel", filters.channel);
  if (filters.category) params.set("category", filters.category);
  if (filters.q) params.set("q", filters.q);
  if (page && page > 1) params.set("page", String(page));
  return params.toString();
}

function makeCsvHref(filters: AdminFinanceFilters) {
  return `/api/admin/finanzas/export?${queryString(filters)}`;
}

function hasMoreRows(total: string, offset: number, visible: number) {
  const nextOffset = String(offset + visible);
  return total.length > nextOffset.length || (total.length === nextOffset.length && total > nextOffset);
}

export function AdminFinanceView({
  change,
  filters,
  requestId,
  report,
  failed,
}: {
  change: string;
  filters: AdminFinanceFilters;
  requestId: string;
  report: AdminFinanceReport | null;
  failed: boolean;
}) {
  const offset = (filters.page - 1) * 25;
  const hasNext = report ? hasMoreRows(report.rowCount, offset, report.items.length) : false;
  const exportUrl = makeCsvHref(filters);

  return (
    <section className="admin-finance" aria-labelledby="admin-finance-title">
      <header className="admin-dashboard__header">
        <div>
          <p className="eyebrow">Administración · MFA AAL2</p>
          <h1 id="admin-finance-title">Finanzas y comisiones.</h1>
          <p className="admin-dashboard__intro">Revisa operaciones e importes de referencia. Paradise no procesa cargos ni recibe o transfiere dinero.</p>
        </div>
        <a className="button button--secondary" href={exportUrl}>Descargar CSV</a>
      </header>

      {change === "saved" ? <p className="form-feedback form-feedback--success" role="status">La tasa quedó versionada y el cambio se registró en la auditoría.</p> : null}
      {change === "unchanged" ? <p className="privacy-notice" role="status">La tasa ya tenía ese valor; no se creó otra versión.</p> : null}
      {change === "invalid" ? <p className="field-error" role="alert">Indica una tasa válida entre 0% y 100% con hasta dos decimales.</p> : null}
      {change === "forbidden" ? <p className="privacy-notice" role="alert">La sesión no tiene autorización para modificar la tasa.</p> : null}
      {change === "conflict" ? <p className="privacy-notice" role="alert">Existe una configuración de tasa futura; revisa el historial de reglas.</p> : null}
      {change === "error" ? <p className="field-error" role="alert">No se pudo guardar la configuración financiera.</p> : null}

      <form action="/admin/finanzas" className="admin-finance__filters" method="get">
        <label className="form-field" htmlFor="finance-from"><span>Desde (hora local Paradise)</span><input id="finance-from" name="from" type="date" required defaultValue={filters.from} /></label>
        <label className="form-field" htmlFor="finance-to"><span>Hasta (hora local Paradise)</span><input id="finance-to" name="to" type="date" required defaultValue={filters.to} /></label>
        <label className="form-field" htmlFor="finance-query"><span>Buscar usuario o artículo</span><input autoComplete="off" id="finance-query" maxLength={64} minLength={2} name="q" type="search" defaultValue={filters.q} placeholder="Usuario o título" /></label>
        <label className="form-field" htmlFor="finance-status"><span>Estado</span><select defaultValue={filters.status} id="finance-status" name="status"><option value="">Todos</option>{Object.entries(financeStatusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label className="form-field" htmlFor="finance-channel"><span>Canal</span><select defaultValue={filters.channel} id="finance-channel" name="channel"><option value="">Todos</option>{Object.entries(financeChannelLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label className="form-field" htmlFor="finance-category"><span>Categoría</span><select defaultValue={filters.category} id="finance-category" name="category"><option value="">Todas</option>{report?.categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
        <button className="button button--primary" type="submit">Aplicar filtros</button>
      </form>

      {failed || !report ? (
        <p className="privacy-notice" role="alert">No se pudo consultar el reporte financiero de forma segura.</p>
      ) : (
        <>
          <p className="admin-users__count" role="status">{report.rowCount} operaciones · página {filters.page} · importes de referencia</p>
          <FinanceOverview report={report} />
          <div className="admin-finance__breakdowns">
            <FinanceBreakdown title="Volumen por categoría" rows={report.byCategory.map((row) => ({ label: row.category, count: row.completedCount, amount: row.grossMxnMinor, detail: `${formatMxnMinor(row.commissionPostedNetMxnMinor)} de comisión calculada` }))} />
            <FinanceBreakdown title="Volumen por vendedor" rows={report.bySeller.map((row) => ({ label: `@${row.username}`, count: row.completedCount, amount: row.grossMxnMinor, detail: `${formatMxnMinor(row.commissionPostedNetMxnMinor)} de comisión calculada` }))} />
          </div>

          <section className="admin-dashboard-card admin-finance__recent" aria-labelledby="finance-recent-title">
            <div className="admin-dashboard-card__heading"><div><h2 id="finance-recent-title">Operaciones recientes</h2><p>Las más recientes dentro de los filtros seleccionados.</p></div><a className="button button--secondary" href="#finance-transactions">Ver detalle completo</a></div>
            {report.items.length ? <ol className="admin-finance__recent-list">{report.items.slice(0, 5).map((row) => <li key={row.transactionId}>
              <div className="admin-finance__recent-main"><span className="admin-finance__recent-title">{row.title}</span><span>{row.category} · @{row.sellerUsername}</span></div>
              <div className="admin-finance__recent-value"><strong>{formatMxnMinor(row.grossMxnMinor)}</strong><span>{financeStatusLabels[row.status]} · {financeChannelLabels[row.channel]}</span></div>
              <time dateTime={row.createdAt}>{formatDate(row.createdAt)}</time>
            </li>)}</ol> : <p className="empty-state">No hay operaciones para estos filtros.</p>}
          </section>

          <section className="admin-dashboard-card" aria-labelledby="finance-transactions-title" id="finance-transactions">
            <div className="admin-dashboard-card__heading"><div><h2 id="finance-transactions-title">Operaciones</h2><p>Los importes de cierres externos son declarados por el vendedor, sin pago ni comisión Paradise.</p></div></div>
            {report.items.length ? <div className="admin-finance__table-scroll"><table className="admin-finance__table admin-finance__table--transactions"><thead><tr><th>Referencia y fecha</th><th>Artículo / categoría</th><th>Vendedor / comprador</th><th>Canal / estado</th><th>Importe</th><th>Comisión</th><th>Registro interno</th></tr></thead><tbody>{report.items.map((row) => <tr key={row.transactionId}>
              <td><code title={row.transactionId}>#{row.transactionId.slice(0, 8)}</code><time dateTime={row.createdAt}>{formatDate(row.createdAt)}</time></td>
              <td><strong>{row.title}</strong><span>{row.category}</span></td>
              <td><span>@{row.sellerUsername}</span><span>{row.buyerUsername ? `@${row.buyerUsername}` : "Sin comprador Paradise"}</span></td>
              <td><span>{financeChannelLabels[row.channel]}</span><span>{financeStatusLabels[row.status]}</span>{row.paymentMode && row.paymentStatus ? <small>Pago interno · {paymentStatusLabels[row.paymentStatus]}</small> : null}</td>
              <td>{formatMxnMinor(row.grossMxnMinor)}{row.channel === "external" ? <small>Declarado fuera de Paradise</small> : null}</td>
              <td>{row.commissionMxnMinor === null ? "—" : <>{formatMxnMinor(row.commissionMxnMinor)}<small>{formatRateBps(row.commissionRateBps)} · {row.commissionStatus ? commissionStatusLabels[row.commissionStatus] : ""}</small></>}</td>
              <td><span>Comisión: {formatMxnMinor(row.commissionPostedNetMxnMinor)}</span><span>Vendedor: {formatMxnMinor(row.sellerNetPostedMxnMinor)}</span>{row.refundMxnMinor ? <small>Reembolso: {formatMxnMinor(row.refundMxnMinor)}</small> : null}</td>
            </tr>)}</tbody></table></div> : <p className="empty-state">No hay operaciones para estos filtros.</p>}
            <nav aria-label="Páginas de operaciones" className="admin-pagination">
              {filters.page > 1 ? <Link className="button button--secondary" href={`/admin/finanzas?${queryString(filters, filters.page - 1)}`}>Anterior</Link> : <span />}
              {hasNext ? <Link className="button button--secondary" href={`/admin/finanzas?${queryString(filters, filters.page + 1)}`}>Siguiente</Link> : null}
            </nav>
          </section>

          <section className="admin-finance__settings">
            <div className="admin-dashboard-card">
              <p className="eyebrow">Configuración financiera · admin global</p>
              <h2>Tasa de comisión</h2>
              <p>La nueva tasa se aplica desde la hora de la base de datos a operaciones futuras. Cada transacción conserva su tasa original. No modifica snapshots o ventas previas.</p>
              <form action={setAdminCommissionRateAction} className="admin-finance__rate-form">
                <input name="clientRequestId" type="hidden" value={requestId} />
                <label className="form-field" htmlFor="commission-rate"><span>Nueva tasa (%)</span><input autoComplete="off" id="commission-rate" inputMode="decimal" max="100" min="0" name="rate" pattern="(?:0|[1-9]\d?|100)(?:\.\d{1,2})?" step="0.01" type="number" defaultValue={report.currentCommissionRateBps === null ? "10.00" : (report.currentCommissionRateBps / 100).toFixed(2)} required /></label>
                <button className="button button--primary" type="submit">Guardar nueva tasa</button>
              </form>
              <p className="privacy-notice">Antes de otros cargos: $1,000.00 MXN con 10% equivale a $100.00 MXN de comisión. Cálculo exacto en centavos.</p>
            </div>
            <div className="admin-dashboard-card">
              <h2>Historial de tasas</h2>
              {report.commissionRules.length ? <ol className="admin-finance__rules">{report.commissionRules.map((rule, index) => <li key={`${rule.effectiveFrom}-${index}`}><strong>{formatRateBps(rule.rateBps)}</strong><time dateTime={rule.effectiveFrom}>{formatDate(rule.effectiveFrom)}</time><span>{rule.changeReason === "initial_platform_rate" ? "Tasa inicial" : "Cambio administrativo"}{rule.createdByUsername ? ` · @${rule.createdByUsername}` : ""}</span></li>)}</ol> : <p className="empty-state">No hay reglas de comisión registradas.</p>}
            </div>
          </section>
        </>
      )}
    </section>
  );
}

function FinanceOverview({ report }: { report: AdminFinanceReport }) {
  const metrics = [
    { label: "Volumen interno", value: formatMxnMinor(report.summary.internalGrossMxnMinor), detail: "Ventas internas completadas" },
    { label: "Ventas completadas", value: report.summary.internalCompletedCount, detail: "Operaciones dentro del periodo" },
    { label: "Comisión neta calculada", value: formatMxnMinor(report.summary.commissionPostedNetMxnMinor), detail: "Importe de referencia; no es dinero recibido" },
    { label: "Comisión pendiente", value: formatMxnMinor(report.summary.pendingCommissionMxnMinor), detail: "Aún sin asiento final" },
  ];
  const secondary = [
    ["Comisión calculada generada", formatMxnMinor(report.summary.generatedCommissionMxnMinor)],
    ["Comisión calculada revertida", formatMxnMinor(report.summary.reversedCommissionMxnMinor)],
    ["Neto calculado del vendedor", formatMxnMinor(report.summary.sellerNetPostedMxnMinor)],
    ["Registros de pago exitosos", report.summary.successfulPaymentCount],
    ["Reembolsos registrados", report.summary.refundedPaymentCount],
    ["Cierres externos declarados", `${report.summary.externalClosureCount} · ${formatMxnMinor(report.summary.externalReportedMxnMinor)}`],
    ["Tasa actual", formatRateBps(report.currentCommissionRateBps)],
  ] as const;

  return <>
    <div className="admin-finance__headline-metrics">{metrics.map((metric) => <article key={metric.label}><span>{metric.label}</span><strong>{metric.value}</strong><small>{metric.detail}</small></article>)}</div>
    <details className="admin-finance__secondary-metrics"><summary>Ver otros indicadores financieros</summary><dl>{secondary.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></details>
  </>;
}

function barWidth(value: string, maximum: string) {
  const max = BigInt(maximum);
  if (max === BigInt(0)) return 0;
  return Number((BigInt(value) * BigInt(100)) / max);
}

function FinanceBreakdown({ title, rows }: { title: string; rows: { label: string; count: string; amount: string; detail: string }[] }) {
  const maximum = rows.reduce((max, row) => BigInt(row.amount) > BigInt(max) ? row.amount : max, "0");
  return <section className="admin-dashboard-card admin-finance__chart" aria-label={title}>
    <div className="admin-dashboard-card__heading"><div><h2>{title}</h2><p>Ventas internas completadas · periodo y filtros actuales</p></div></div>
    {rows.length ? <ol className="admin-finance__bar-list">{rows.slice(0, 6).map((row) => <li key={row.label}>
      <div className="admin-finance__bar-label"><strong>{row.label}</strong><span>{row.count} {row.count === "1" ? "venta" : "ventas"}</span></div>
      <div className="admin-finance__bar-track" role="meter" aria-label={`Volumen de ${row.label}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={barWidth(row.amount, maximum)}><span style={{ width: `${barWidth(row.amount, maximum)}%` }} /></div>
      <div className="admin-finance__bar-value"><strong>{formatMxnMinor(row.amount)}</strong><span>{row.detail}</span></div>
    </li>)}</ol> : <p className="empty-state">Sin ventas internas completadas con estos filtros.</p>}
  </section>;
}
