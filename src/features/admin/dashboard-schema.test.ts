import { describe, expect, it } from "vitest";
import { adminDashboardConversionSchema, adminDashboardPeriodSchema, adminDashboardRpcSchema, adminDashboardSummarySchema } from "@/features/admin/dashboard-schema";

const validSummary = {
  periodDays: 30,
  generatedAt: "2026-11-30T12:30:00+00:00",
  users: {
    total: "6", active: "5", suspended: "1", restricted: "0", closed: "0", verified: "3", verificationPending: "1",
  },
  listings: {
    total: "3", active: "1", pendingReview: "1", reserved: "0", sold: "1", paused: "0",
  },
  sales: {
    completedInternal: "1", completedInternalGrossMxnMinor: "100000", closedExternal: "0",
    periodCompletedInternal: "1", periodGrossMxnMinor: "100000",
    periodByCategory: [{ category: "Tecnología", completedCount: "1", grossMxnMinor: "100000" }],
  },
  simulatedFinance: {
    paymentSucceededCount: "1", paymentRefundedCount: "0", commissionPendingMxnMinor: "0",
    commissionGeneratedMxnMinor: "10000", commissionReversedMxnMinor: "0", currentCommissionRateBps: 1000,
    realCollectionConfigured: false,
  },
  reports: { openListings: "1", openReviews: "0" },
  dailySales: Array.from({ length: 30 }, (_, index) => ({
    date: `2026-11-${String(index + 1).padStart(2, "0")}`,
    completedCount: index === 29 ? "1" : "0",
    grossMxnMinor: index === 29 ? "100000" : "0",
  })),
  popularCategories: [{ name: "Tecnología", activeListings: "1" }],
  conversion: { available: true, viewRequests: "4", completedInternal: "1", rateBasisPoints: "2500" },
};

describe("admin dashboard response contract", () => {
  it("accepts the SQL summary before conversion metrics are added", () => {
    const databaseSummary: Record<string, unknown> = { ...validSummary };
    delete databaseSummary.conversion;
    expect(adminDashboardRpcSchema.safeParse({ ...databaseSummary, conversionRateAvailable: false }).success).toBe(true);
  });
  it("accepts integer-string money without converting it through floating point", () => {
    const input = structuredClone(validSummary);
    input.sales.completedInternalGrossMxnMinor = "9007199254740993";
    const result = adminDashboardSummarySchema.safeParse(input);
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.sales.completedInternalGrossMxnMinor).toBe("9007199254740993");
  });

  it("rejects amounts with decimal or sign syntax", () => {
    expect(adminDashboardSummarySchema.safeParse({
      ...validSummary,
      sales: { ...validSummary.sales, completedInternalGrossMxnMinor: "100.00" },
    }).success).toBe(false);
  });

  it("rejects a response that represents simulated payments as real collection", () => {
    expect(adminDashboardSummarySchema.safeParse({
      ...validSummary,
      simulatedFinance: { ...validSummary.simulatedFinance, realCollectionConfigured: true },
    }).success).toBe(false);
  });

  it("rejects unexpected fields that could accidentally expose private data", () => {
    expect(adminDashboardSummarySchema.safeParse({ ...validSummary, email: "private@example.test" }).success).toBe(false);
  });

  it("accepts conversion metrics as integer strings and an unavailable ratio without views", () => {
    expect(adminDashboardConversionSchema.safeParse({
      periodDays: 30, viewRequests: "2", completedInternal: "1", rateBasisPoints: "5000",
      generatedAt: "2026-11-30T12:30:00+00:00",
    }).success).toBe(true);
    expect(adminDashboardConversionSchema.safeParse({
      periodDays: 30, viewRequests: "0", completedInternal: "0", rateBasisPoints: null,
      generatedAt: "2026-11-30T12:30:00+00:00",
    }).success).toBe(true);
  });

  it.each([
    ["7", 7],
    ["30", 30],
    ["90", 90],
  ])("accepts the supported %s day period", (input, expected) => {
    expect(adminDashboardPeriodSchema.parse(input)).toBe(expected);
  });

  it.each(["0", "8", "14", "365", "7;drop table"])("rejects the unsupported period %s", (input) => {
    expect(adminDashboardPeriodSchema.safeParse(input).success).toBe(false);
  });
});
