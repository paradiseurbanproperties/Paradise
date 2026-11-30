import { describe, expect, it } from "vitest";
import {
  environmentalFactorCatalogSchema,
  environmentalFactorFormSchema,
  environmentalFactorReviewFormSchema,
} from "@/features/sustainability/environmental-factor-schema";

const requestId = "98000000-0000-4000-8000-000000000001";
const categoryId = "98100000-0000-4000-8000-000000000001";
const factorId = "98200000-0000-4000-8000-000000000001";

const factorForm = {
  categoryId,
  indicatorCode: "avoided_co2e_kg",
  factorValue: "0.12345678",
  uncertaintyPercent: "12.5",
  uncertaintyBasis: "Intervalo reportado por la fuente original.",
  sourceTitle: "Metodología ambiental de prueba",
  sourceUrl: "https://example.org/methodology",
  methodology: "Describe el método, las categorías y los supuestos aplicados.",
  scopeDescription: "Artículos reutilizados en el alcance medido por la fuente.",
  validFrom: "2026-01-01",
  validTo: "",
  clientRequestId: requestId,
};

describe("environmental factor schemas", () => {
  it("normalizes a sourced factor without changing its decimal value", () => {
    const result = environmentalFactorFormSchema.parse(factorForm);
    expect(result).toMatchObject({
      indicatorCode: "avoided_co2e_kg",
      factorValue: 0.12345678,
      unit: "kgCO2e/item",
      uncertaintyPercent: 12.5,
      validTo: null,
    });
  });

  it("rejects non-HTTPS sources, exponent notation, excess precision and reversed dates", () => {
    expect(environmentalFactorFormSchema.safeParse({ ...factorForm, sourceUrl: "http://example.org/source" }).success).toBe(false);
    expect(environmentalFactorFormSchema.safeParse({ ...factorForm, factorValue: "1e-4" }).success).toBe(false);
    expect(environmentalFactorFormSchema.safeParse({ ...factorForm, factorValue: "1.123456789" }).success).toBe(false);
    expect(environmentalFactorFormSchema.safeParse({ ...factorForm, validTo: "2025-12-31" }).success).toBe(false);
  });

  it("requires a reason code that belongs to the selected review decision", () => {
    const valid = environmentalFactorReviewFormSchema.safeParse({
      factorId,
      decision: "approve",
      reasonCode: "methodology_reviewed",
      clientRequestId: requestId,
    });
    const invalid = environmentalFactorReviewFormSchema.safeParse({
      factorId,
      decision: "approve",
      reasonCode: "source_unverified",
      clientRequestId: requestId,
    });
    expect(valid.success).toBe(true);
    expect(invalid.success).toBe(false);
  });

  it("preserves decimal values as strings in the admin DTO", () => {
    const result = environmentalFactorCatalogSchema.parse({
      categories: [{ id: categoryId, name: "Tecnología" }],
      factors: [{
        id: factorId,
        categoryId,
        categoryName: "Tecnología",
        indicatorCode: "avoided_co2e_kg",
        version: 1,
        factorValue: "0.12345678",
        unit: "kgCO2e/item",
        uncertaintyPercent: "12.5000",
        uncertaintyBasis: "Intervalo reportado por la fuente original.",
        sourceTitle: "Metodología ambiental de prueba",
        sourceUrl: "https://example.org/methodology",
        sourceAccessedAt: "2026-11-29",
        methodology: "Describe el método, las categorías y los supuestos aplicados.",
        scopeDescription: "Artículos reutilizados en el alcance medido por la fuente.",
        validFrom: "2026-01-01",
        validTo: null,
        submittedByUsername: "factor_author",
        reviewedByUsername: null,
        submittedAt: "2026-11-29T12:00:00Z",
        reviewedAt: null,
        status: "pending_review",
        reviewReasonCode: null,
        canReview: true,
      }],
      recentEvents: [],
    });
    expect(result.factors[0]?.factorValue).toBe("0.12345678");
  });
});
