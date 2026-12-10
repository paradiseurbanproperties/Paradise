import { z } from "zod";

const aggregateCount = z.string().regex(/^(0|[1-9]\d*)$/);

export const adminDashboardSummarySchema = z.object({
  periodDays: z.number().int().min(7).max(90),
  generatedAt: z.iso.datetime({ offset: true }),
  users: z.object({
    total: aggregateCount,
    active: aggregateCount,
    suspended: aggregateCount,
    restricted: aggregateCount,
    closed: aggregateCount,
    verified: aggregateCount,
    verificationPending: aggregateCount,
  }).strict(),
  listings: z.object({
    total: aggregateCount,
    active: aggregateCount,
    pendingReview: aggregateCount,
    reserved: aggregateCount,
    sold: aggregateCount,
    paused: aggregateCount,
  }).strict(),
  sales: z.object({
    completedInternal: aggregateCount,
    completedInternalGrossMxnMinor: aggregateCount,
    closedExternal: aggregateCount,
    periodCompletedInternal: aggregateCount,
    periodGrossMxnMinor: aggregateCount,
    periodByCategory: z.array(z.object({
      category: z.string().min(1).max(80),
      completedCount: aggregateCount,
      grossMxnMinor: aggregateCount,
    }).strict()).max(20),
  }).strict(),
  simulatedFinance: z.object({
    paymentSucceededCount: aggregateCount,
    paymentRefundedCount: aggregateCount,
    commissionPendingMxnMinor: aggregateCount,
    commissionGeneratedMxnMinor: aggregateCount,
    commissionReversedMxnMinor: aggregateCount,
    currentCommissionRateBps: z.number().int().min(0).max(10_000).nullable(),
    realCollectionConfigured: z.literal(false),
  }).strict(),
  reports: z.object({
    openListings: aggregateCount,
    openReviews: aggregateCount,
  }).strict(),
  dailySales: z.array(z.object({
    date: z.iso.date(),
    completedCount: aggregateCount,
    grossMxnMinor: aggregateCount,
  }).strict()).min(7).max(90),
  popularCategories: z.array(z.object({
    name: z.string().min(1).max(80),
    activeListings: aggregateCount,
  }).strict()).max(8),
  conversion: z.object({
    available: z.boolean(),
    viewRequests: aggregateCount,
    completedInternal: aggregateCount,
    rateBasisPoints: aggregateCount.nullable(),
  }).strict(),
}).strict();

export const adminDashboardRpcSchema = adminDashboardSummarySchema
  .omit({ conversion: true })
  .extend({ conversionRateAvailable: z.literal(false) })
  .strict();

export const adminDashboardConversionSchema = z.object({
  periodDays: z.number().int().min(7).max(90),
  viewRequests: aggregateCount,
  completedInternal: aggregateCount,
  rateBasisPoints: aggregateCount.nullable(),
  generatedAt: z.iso.datetime({ offset: true }),
}).strict();

export type AdminDashboardSummary = z.infer<typeof adminDashboardSummarySchema>;

export const adminDashboardPeriodSchema = z.union([
  z.literal("7").transform(() => 7),
  z.literal("30").transform(() => 30),
  z.literal("90").transform(() => 90),
]);
