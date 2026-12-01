import { describe, expect, it } from "vitest";
import { parseListingApproximateLocation, parseListingFormData } from "@/features/listings/schemas";

const categoryId = "71000000-0000-4000-8000-000000000001";

function makeForm(overrides: Record<string, string> = {}) {
  const form = new FormData();
  const fields: Record<string, string> = {
    categoryId,
    title: "Silla restaurada",
    description: "Silla de madera restaurada, lista para seguir en uso.",
    brand: "",
    physicalCondition: "good",
    circularityType: "restored",
    priceMxn: "1,234.50",
    weightGrams: "4200",
    municipality: "Coyoacán",
    state: "Ciudad de México",
    ...overrides,
  };

  Object.entries(fields).forEach(([key, value]) => form.set(key, value));
  form.append("deliveryOptions", "pickup");
  form.append("deliveryOptions", "local_delivery");
  return form;
}

describe("validación de publicaciones", () => {
  it("convierte MXN a centavos exactos y normaliza campos opcionales", () => {
    const parsed = parseListingFormData(makeForm());
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    expect(parsed.data.price_mxn_minor).toBe(123450);
    expect(parsed.data.brand).toBeNull();
    expect(parsed.data.weight_grams).toBe(4200);
    expect(parsed.data.delivery_options).toEqual(["pickup", "local_delivery"]);
  });

  it("rechaza exponente, más de dos decimales y montos sobre el límite", () => {
    expect(parseListingFormData(makeForm({ priceMxn: "1e3" })).success).toBe(false);
    expect(parseListingFormData(makeForm({ priceMxn: "12.345" })).success).toBe(false);
    expect(parseListingFormData(makeForm({ priceMxn: "10000000000.00" })).success).toBe(false);
  });

  it("valida condición, descripción, peso y entrega en servidor", () => {
    expect(parseListingFormData(makeForm({ physicalCondition: "like-new" })).success).toBe(false);
    expect(parseListingFormData(makeForm({ description: "corto" })).success).toBe(false);
    expect(parseListingFormData(makeForm({ weightGrams: "0" })).success).toBe(false);
    expect(parseListingFormData(makeForm({ categoryId: "not-a-uuid" })).success).toBe(false);
  });

  it("guarda un precio de volumen menor al precio individual", () => {
    const parsed = parseListingFormData(makeForm({
      isWholesale: "on",
      wholesaleMinQuantity: "12",
      wholesalePriceMxn: "900.00",
    }));
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    expect(parsed.data.wholesale_min_quantity).toBe(12);
    expect(parsed.data.wholesale_price_mxn_minor).toBe(90000);
  });

  it("acepta ubicaciones aproximadas redondeadas y permite omitirlas", () => {
    expect(parseListingApproximateLocation(makeForm()).data).toBeNull();
    expect(parseListingApproximateLocation(makeForm({ approximateLatitude: "19.43", approximateLongitude: "-99.13" })))
      .toMatchObject({ success: true, data: { latitude: 19.43, longitude: -99.13 } });
  });

  it("rechaza coordenadas incompletas, fuera de rango o con demasiados decimales", () => {
    expect(parseListingApproximateLocation(makeForm({ approximateLatitude: "19.43" })).success).toBe(false);
    expect(parseListingApproximateLocation(makeForm({ approximateLatitude: "91", approximateLongitude: "-99.13" })).success).toBe(false);
    expect(parseListingApproximateLocation(makeForm({ approximateLatitude: "19.432", approximateLongitude: "-99.13" })).success).toBe(false);
  });

  it("rechaza cantidad mínima baja o precio de volumen mayor que el individual", () => {
    expect(parseListingFormData(makeForm({ isWholesale: "on", wholesaleMinQuantity: "1", wholesalePriceMxn: "900" })).success).toBe(false);
    expect(parseListingFormData(makeForm({ isWholesale: "on", wholesaleMinQuantity: "10", wholesalePriceMxn: "2000" })).success).toBe(false);
  });
});
