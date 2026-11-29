import { describe, expect, it } from "vitest";
import { listingReportInputSchema, parseListingReportFormData } from "@/features/listings/report-schemas";

const listingId = "81000000-0000-4000-8000-000000000001";

describe("listingReportInputSchema", () => {
  it("accepts a valid report about an allowed reason", () => {
    expect(listingReportInputSchema.safeParse({
      listingId,
      reasonCode: "counterfeit",
      details: "La marca no coincide con el artículo recibido.",
    }).success).toBe(true);
  });

  it("requires enough context for the other reason", () => {
    expect(listingReportInputSchema.safeParse({ listingId, reasonCode: "other", details: "Motivo corto" }).success).toBe(false);
    expect(listingReportInputSchema.safeParse({ listingId, reasonCode: "other", details: "Hay un incumplimiento descrito con detalle." }).success).toBe(true);
  });

  it("rejects unknown reasons, malformed listing IDs, and oversized details", () => {
    expect(listingReportInputSchema.safeParse({ listingId, reasonCode: "unknown", details: "" }).success).toBe(false);
    expect(listingReportInputSchema.safeParse({ listingId: "bad-id", reasonCode: "unsafe_item", details: "" }).success).toBe(false);
    expect(listingReportInputSchema.safeParse({ listingId, reasonCode: "unsafe_item", details: "x".repeat(1201) }).success).toBe(false);
  });

  it("trims details from FormData and does not accept non-text fields", () => {
    const form = new FormData();
    form.set("listingId", listingId);
    form.set("reasonCode", "counterfeit");
    form.set("details", "  El anuncio muestra una marca distinta.  ");

    expect(parseListingReportFormData(form)).toMatchObject({
      success: true,
      data: { details: "El anuncio muestra una marca distinta." },
    });

    form.set("details", new File(["no"] , "details.txt", { type: "text/plain" }));
    expect(parseListingReportFormData(form).success).toBe(false);
  });
});
