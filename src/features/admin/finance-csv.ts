import {
  financeChannelLabels,
  financeStatusLabels,
  type AdminFinanceReport,
} from "@/features/admin/finance-schema";

const commissionStatusLabels = {
  pending: "Pendiente",
  simulated: "Simulada",
  cancelled: "Cancelada",
  reversed: "Revertida",
} as const;

function decimalFromMinor(value: string) {
  const negative = value.startsWith("-");
  const digits = negative ? value.slice(1) : value;
  const normalized = digits.padStart(3, "0");
  const decimal = `${normalized.slice(0, -2)}.${normalized.slice(-2)}`;
  return negative && digits !== "0" ? `-${decimal}` : decimal;
}

function decimalFromBps(value: number | null) {
  if (value === null) return "";
  return `${Math.floor(value / 100)}.${String(value % 100).padStart(2, "0")}`;
}

export function escapeCsvCell(value: string | number | null) {
  const text = value === null ? "" : String(value);
  const protectedText = /^[\s\uFEFF]*[=+\-@]/u.test(text) ? `'${text}` : text;
  return `"${protectedText.replaceAll('"', '""')}"`;
}

export function serializeAdminFinanceCsv(report: AdminFinanceReport) {
  const header = [
    "referencia_transaccion",
    "fecha_utc",
    "canal",
    "estado_transaccion",
    "publicacion",
    "categoria",
    "vendedor_usuario",
    "comprador_usuario",
    "moneda",
    "importe_bruto_mxn",
    "tasa_comision_pct",
    "comision_snapshot_mxn",
    "estado_comision",
    "neto_vendedor_snapshot_mxn",
    "modo_pago",
    "estado_pago",
    "reembolso_mxn",
    "comision_ledger_neto_mxn",
    "neto_vendedor_ledger_mxn",
  ];
  const rows = report.items.map((item) => [
    item.transactionId,
    item.createdAt,
    financeChannelLabels[item.channel],
    financeStatusLabels[item.status],
    item.title,
    item.category,
    item.sellerUsername,
    item.buyerUsername,
    item.currency,
    decimalFromMinor(item.grossMxnMinor),
    decimalFromBps(item.commissionRateBps),
    item.commissionMxnMinor === null ? null : decimalFromMinor(item.commissionMxnMinor),
    item.commissionStatus === null ? null : commissionStatusLabels[item.commissionStatus],
    item.sellerNetMxnMinor === null ? null : decimalFromMinor(item.sellerNetMxnMinor),
    item.paymentMode === null ? null : "Simulado",
    item.paymentStatus,
    item.refundMxnMinor === null ? null : decimalFromMinor(item.refundMxnMinor),
    decimalFromMinor(item.commissionPostedNetMxnMinor),
    decimalFromMinor(item.sellerNetPostedMxnMinor),
  ]);

  return `\uFEFF${[header, ...rows].map((row) => row.map(escapeCsvCell).join(",")).join("\r\n")}\r\n`;
}
