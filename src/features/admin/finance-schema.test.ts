import { describe, expect, it } from "vitest";
import {
  adminCommissionRateFormSchema,
  adminFinanceReportSchema,
  getDefaultAdminFinanceRange,
  parseAdminFinanceQuery,
} from "@/features/admin/finance-schema";

const now = new Date("2026-11-30T18:00:00.000Z");

describe("admin finance filters and contracts", () => {
  it("defaults to the last 30 calendar days in the platform time zone", () => {
    expect(getDefaultAdminFinanceRange(now)).toEqual({ from: "2026-11-01", to: "2026-11-30" });
    expect(parseAdminFinanceQuery({}, now)).toMatchObject({
      invalid: false,
      filters: { from: "2026-11-01", to: "2026-11-30", page: 1, status: "", channel: "", category: "", q: "" },
    });
  });

  it("validates calendar ranges, status, channel, category and bounded search", () => {
    expect(parseAdminFinanceQuery({ from: "2026-11-01", to: "2026-11-30", status: "completed", channel: "internal", q: "  seller_demo  " }, now)).toMatchObject({
      invalid: false,
      filters: { q: "seller_demo", status: "completed", channel: "internal" },
    });
    expect(parseAdminFinanceQuery({ from: "2026-02-30", to: "2026-11-30" }, now).invalid).toBe(true);
    expect(parseAdminFinanceQuery({ from: "2026-12-01", to: "2026-12-01" }, now).invalid).toBe(true);
    expect(parseAdminFinanceQuery({ from: "2025-10-01", to: "2026-11-30" }, now).invalid).toBe(true);
    expect(parseAdminFinanceQuery({ from: "2026-11-01", to: "2026-11-30", status: "disputed" }, now).invalid).toBe(true);
    expect(parseAdminFinanceQuery({ from: "2026-11-01", to: "2026-11-30", q: "x" }, now).invalid).toBe(true);
    expect(parseAdminFinanceQuery({ from: "2026-11-01", to: "2026-11-30", page: "202" }, now).invalid).toBe(true);
  });

  it("converts commission percentages to exact basis points without floating point", () => {
    expect(adminCommissionRateFormSchema.parse({ rate: "10", clientRequestId: "95000000-0000-4000-8000-000000000001" }).rateBps).toBe(1000);
    expect(adminCommissionRateFormSchema.parse({ rate: "10.5", clientRequestId: "95000000-0000-4000-8000-000000000002" }).rateBps).toBe(1050);
    expect(adminCommissionRateFormSchema.parse({ rate: "0.01", clientRequestId: "95000000-0000-4000-8000-000000000003" }).rateBps).toBe(1);
    expect(adminCommissionRateFormSchema.safeParse({ rate: "100.01", clientRequestId: "95000000-0000-4000-8000-000000000004" }).success).toBe(false);
    expect(adminCommissionRateFormSchema.safeParse({ rate: "1.001", clientRequestId: "95000000-0000-4000-8000-000000000005" }).success).toBe(false);
  });

  it("rejects a report containing private email or an unknown mode", () => {
    const report = {
      generatedAt: "2026-11-30T12:00:00Z",
      rowCount: "0",
      limit: 25,
      offset: 0,
      hasMore: false,
      currentCommissionRateBps: 1000,
      realCollectionConfigured: false,
      summary: {
        internalCompletedCount: "0", internalGrossMxnMinor: "0", externalClosureCount: "0",
        externalReportedMxnMinor: "0", pendingCommissionMxnMinor: "0", generatedCommissionMxnMinor: "0",
        reversedCommissionMxnMinor: "0", commissionPostedNetMxnMinor: "0", sellerNetPostedMxnMinor: "0",
        successfulPaymentCount: "0", refundedPaymentCount: "0",
      },
      items: [], byCategory: [], bySeller: [], categories: [], commissionRules: [],
    };
    expect(adminFinanceReportSchema.safeParse(report).success).toBe(true);
    expect(adminFinanceReportSchema.safeParse({ ...report, customerEmail: "private@example.test" }).success).toBe(false);
  });
});
