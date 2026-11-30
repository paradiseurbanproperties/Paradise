import { describe, expect, it } from "vitest";
import { escapeCsvCell, serializeAdminFinanceCsv } from "@/features/admin/finance-csv";
import type { AdminFinanceReport } from "@/features/admin/finance-schema";

describe("admin financial CSV", () => {
  it("quotes cells and neutralizes formula prefixes after whitespace", () => {
    expect(escapeCsvCell('mueble, "restaurado"')).toBe('"mueble, ""restaurado"""');
    expect(escapeCsvCell("  =HYPERLINK(\"https://example.invalid\")")).toBe('"\'  =HYPERLINK(""https://example.invalid"")"');
    expect(escapeCsvCell("-10")).toBe('"\'-10"');
  });

  it("serializes integer minor units precisely and excludes private identifiers", () => {
    const report = {
      generatedAt: "2026-11-30T12:00:00Z",
      rowCount: "1",
      limit: 5000,
      offset: 0,
      hasMore: false,
      currentCommissionRateBps: 1000,
      realCollectionConfigured: false,
      summary: {
        internalCompletedCount: "1",
        internalGrossMxnMinor: "100005",
        externalClosureCount: "0",
        externalReportedMxnMinor: "0",
        pendingCommissionMxnMinor: "0",
        generatedCommissionMxnMinor: "10001",
        reversedCommissionMxnMinor: "0",
        commissionPostedNetMxnMinor: "10001",
        sellerNetPostedMxnMinor: "90004",
        successfulPaymentCount: "1",
        refundedPaymentCount: "0",
      },
      items: [{
        transactionId: "95000000-0000-4000-8000-000000000001",
        createdAt: "2026-11-30T12:00:00Z",
        channel: "internal",
        status: "completed",
        title: "Libro reutilizado",
        category: "Libros",
        sellerUsername: "seller_demo",
        buyerUsername: "buyer_demo",
        grossMxnMinor: "100005",
        currency: "MXN",
        commissionRateBps: 1000,
        commissionMxnMinor: "10001",
        commissionStatus: "simulated",
        sellerNetMxnMinor: "90004",
        paymentStatus: "succeeded",
        paymentMode: "simulated",
        refundMxnMinor: null,
        commissionPostedNetMxnMinor: "10001",
        sellerNetPostedMxnMinor: "90004",
      }],
      byCategory: [],
      bySeller: [],
      categories: [],
      commissionRules: [],
    } satisfies AdminFinanceReport;

    const csv = serializeAdminFinanceCsv(report);
    expect(csv).toContain('"1000.05"');
    expect(csv).toContain('"10.00"');
    expect(csv).toContain('"100.01"');
    expect(csv).not.toContain("@example");
    expect(csv).not.toContain("buyer_id");
  });
});
