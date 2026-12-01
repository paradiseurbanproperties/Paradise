import { z } from "zod";
import { platformTimeZone } from "@/config/locale";
import { mexicoCityDateStartUtc, mexicoCityDayAfterStartUtc } from "@/features/search/dates";

const countValue = z.string().regex(/^(0|[1-9]\d*)$/);
const signedMinorValue = z.string().regex(/^-?(0|[1-9]\d*)$/);
const transactionStatuses = [
  "pending_payment",
  "paid",
  "awaiting_delivery",
  "delivered",
  "completed",
  "cancelled",
  "refunded",
  "externally_closed",
] as const;

export const financeStatusLabels: Record<(typeof transactionStatuses)[number], string> = {
  pending_payment: "Pendiente de confirmación",
  paid: "Fondos retenidos",
  awaiting_delivery: "Fondos retenidos · entrega pendiente",
  delivered: "Entrega reportada · fondos retenidos",
  completed: "Pago liberado",
  cancelled: "Cancelada",
  refunded: "Reembolso registrado",
  externally_closed: "Cierre externo",
};

export const financeChannelLabels = { internal: "Paradise", external: "Externa" } as const;
const financeStatusSchema = z.enum(transactionStatuses);

export const adminFinanceReportSchema = z.object({
  generatedAt: z.iso.datetime({ offset: true }),
  rowCount: countValue,
  limit: z.number().int().min(1).max(5000),
  offset: z.number().int().min(0).max(5000),
  hasMore: z.boolean(),
  currentCommissionRateBps: z.number().int().min(0).max(10_000).nullable(),
  realCollectionConfigured: z.literal(false),
  summary: z.object({
    internalCompletedCount: countValue,
    internalGrossMxnMinor: countValue,
    externalClosureCount: countValue,
    externalReportedMxnMinor: countValue,
    pendingCommissionMxnMinor: countValue,
    generatedCommissionMxnMinor: countValue,
    reversedCommissionMxnMinor: countValue,
    commissionPostedNetMxnMinor: signedMinorValue,
    sellerNetPostedMxnMinor: signedMinorValue,
    successfulPaymentCount: countValue,
    refundedPaymentCount: countValue,
  }).strict(),
  items: z.array(z.object({
    transactionId: z.uuid(),
    createdAt: z.iso.datetime({ offset: true }),
    channel: z.enum(["internal", "external"]),
    status: financeStatusSchema,
    title: z.string().min(1).max(300),
    category: z.string().min(1).max(100),
    sellerUsername: z.string().min(3).max(30),
    buyerUsername: z.string().min(3).max(30).nullable(),
    grossMxnMinor: countValue,
    currency: z.literal("MXN"),
    commissionRateBps: z.number().int().min(0).max(10_000).nullable(),
    commissionMxnMinor: countValue.nullable(),
    commissionStatus: z.enum(["pending", "simulated", "cancelled", "reversed"]).nullable(),
    sellerNetMxnMinor: countValue.nullable(),
    paymentStatus: z.enum(["pending", "succeeded", "failed", "cancelled", "refunded"]).nullable(),
    paymentMode: z.literal("simulated").nullable(),
    refundMxnMinor: countValue.nullable(),
    commissionPostedNetMxnMinor: signedMinorValue,
    sellerNetPostedMxnMinor: signedMinorValue,
  }).strict()).max(5000),
  byCategory: z.array(z.object({
    category: z.string().min(1).max(100),
    completedCount: countValue,
    grossMxnMinor: countValue,
    commissionPostedNetMxnMinor: signedMinorValue,
  }).strict()).max(20),
  bySeller: z.array(z.object({
    username: z.string().min(3).max(30),
    completedCount: countValue,
    grossMxnMinor: countValue,
    commissionPostedNetMxnMinor: signedMinorValue,
  }).strict()).max(20),
  categories: z.array(z.object({ id: z.uuid(), name: z.string().min(1).max(80) }).strict()).max(100),
  commissionRules: z.array(z.object({
    rateBps: z.number().int().min(0).max(10_000),
    effectiveFrom: z.iso.datetime({ offset: true }),
    createdAt: z.iso.datetime({ offset: true }),
    createdByUsername: z.string().min(3).max(30).nullable(),
    changeReason: z.enum(["initial_platform_rate", "admin_rate_change"]),
  }).strict()).max(25),
}).strict();

export const adminCommissionRateFormSchema = z.object({
  rate: z.string().trim().regex(/^(?:0|[1-9]\d?|100)(?:\.\d{1,2})?$/),
  clientRequestId: z.uuid(),
}).strict().transform(({ rate, clientRequestId }) => {
  const [whole, fraction = ""] = rate.split(".");
  return {
    clientRequestId,
    rateBps: Number(whole) * 100 + Number(fraction.padEnd(2, "0")),
  };
}).refine((value) => value.rateBps <= 10_000, {
  path: ["rate"],
  message: "La tasa no puede superar 100%.",
});

export const adminCommissionRateResultSchema = z.object({
  changed: z.boolean(),
  rateBps: z.number().int().min(0).max(10_000),
  effectiveFrom: z.iso.datetime({ offset: true }),
  ruleId: z.uuid(),
}).strict();

const financeQuerySchema = z.object({
  from: z.iso.date(),
  to: z.iso.date(),
  status: z.union([z.literal(""), financeStatusSchema]),
  channel: z.union([z.literal(""), z.enum(["internal", "external"])]),
  category: z.union([z.literal(""), z.uuid()]),
  q: z.string().trim().max(64),
  page: z.string().regex(/^[1-9]\d{0,2}$/).refine((value) => Number(value) <= 201),
}).superRefine((query, context) => {
  if (query.from > query.to) {
    context.addIssue({ code: "custom", path: ["to"], message: "La fecha final debe ser igual o posterior a la inicial." });
  }
  const start = Date.parse(`${query.from}T00:00:00Z`);
  const end = Date.parse(`${query.to}T00:00:00Z`);
  if (Number.isFinite(start) && Number.isFinite(end) && end - start > 365 * 24 * 60 * 60 * 1000) {
    context.addIssue({ code: "custom", path: ["to"], message: "El periodo máximo es de 366 días." });
  }
  if (query.q.length === 1) {
    context.addIssue({ code: "custom", path: ["q"], message: "Escribe al menos dos caracteres para buscar." });
  }
});

export type AdminFinanceFilters = {
  from: string;
  to: string;
  status: (typeof transactionStatuses)[number] | "";
  channel: "internal" | "external" | "";
  category: string;
  q: string;
  page: number;
};

export type AdminFinanceReport = z.infer<typeof adminFinanceReportSchema>;

export function getPlatformDate(now: Date) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", {
    timeZone: platformTimeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now).map(({ type, value }) => [type, value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function getDefaultAdminFinanceRange(now = new Date()) {
  const to = getPlatformDate(now);
  const start = new Date(`${to}T12:00:00.000Z`);
  start.setUTCDate(start.getUTCDate() - 29);
  return { from: start.toISOString().slice(0, 10), to };
}

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

export function parseAdminFinanceQuery(
  params: Record<string, string | string[] | undefined>,
  now = new Date(),
) {
  const defaults = getDefaultAdminFinanceRange(now);
  const parsed = financeQuerySchema.safeParse({
    from: first(params.from) || defaults.from,
    to: first(params.to) || defaults.to,
    status: first(params.status),
    channel: first(params.channel),
    category: first(params.category),
    q: first(params.q),
    page: first(params.page) || "1",
  });

  if (!parsed.success || parsed.data.to > getPlatformDate(now)) {
    return { invalid: true as const, filters: null };
  }
  try {
    mexicoCityDateStartUtc(parsed.data.from);
    mexicoCityDayAfterStartUtc(parsed.data.to);
  } catch {
    return { invalid: true as const, filters: null };
  }

  return {
    invalid: false as const,
    filters: {
      from: parsed.data.from,
      to: parsed.data.to,
      status: parsed.data.status,
      channel: parsed.data.channel,
      category: parsed.data.category,
      q: parsed.data.q,
      page: Number(parsed.data.page),
    } satisfies AdminFinanceFilters,
  };
}
