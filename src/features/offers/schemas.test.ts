import { describe, expect, it } from "vitest";
import { amountMxnSchema, createOfferSchema } from "@/features/offers/schemas";

describe("importes de ofertas en MXN", () => {
  it("convierte pesos y centavos a unidades menores enteras", () => {
    expect(amountMxnSchema.parse("125")).toBe(12500);
    expect(amountMxnSchema.parse("125.4")).toBe(12540);
    expect(amountMxnSchema.parse("0.09")).toBe(9);
    expect(amountMxnSchema.parse("0")).toBe(0);
  });

  it.each(["-1", "1.234", "1,25", "1e3", "10000000000.00", ""]) (
    "rechaza un importe inválido: %s",
    (value) => expect(amountMxnSchema.safeParse(value).success).toBe(false),
  );

  it("normaliza la oferta inicial sin aceptar una identidad de usuario", () => {
    const parsed = createOfferSchema.parse({
      conversationId: "97000000-0000-4000-8000-000000000001",
      amountMxn: "25.50",
      clientRequestId: "97000000-0000-4000-8000-000000000002",
      parentOfferId: "",
    });
    expect(parsed.amountMxn).toBe(2550);
    expect(parsed.parentOfferId).toBeNull();
    expect("userId" in parsed).toBe(false);
  });
});
