import { describe, expect, it } from "vitest";
import { parseDonationOfferForm, parseDonationRequestForm, parseOrganizationForm } from "./schemas";

function makeForm(values: Record<string, string>) {
  const form = new FormData();
  Object.entries(values).forEach(([key, value]) => form.set(key, value));
  return form;
}

describe("formularios de donaciones", () => {
  it("valida el tipo y la ubicación de una institución", () => {
    expect(parseOrganizationForm(makeForm({
      name: "Escuela Primaria Amanecer",
      organizationType: "school",
      website: "https://escuela.example",
      municipality: "Tlalpan",
      state: "Ciudad de México",
    })).success).toBe(true);
    expect(parseOrganizationForm(makeForm({ name: "Escuela Amanecer", organizationType: "school", website: "javascript:alert(1)", municipality: "Tlalpan", state: "Ciudad de México" })).success).toBe(false);
    expect(parseOrganizationForm(makeForm({ name: "E", organizationType: "unknown", municipality: "X", state: "Y" })).success).toBe(false);
  });

  it("acepta una solicitud de material con cantidad y unidad válidas", () => {
    const parsed = parseDonationRequestForm(makeForm({
      title: "Libros para biblioteca escolar",
      description: "Buscamos libros infantiles en buen estado para ampliar la biblioteca de la escuela.",
      materialType: "books",
      quantity: "35",
      unit: "pieza",
    }));
    expect(parsed.success).toBe(true);
    expect(parseDonationRequestForm(makeForm({ title: "libros", description: "corto", materialType: "books", quantity: "-1", unit: "pieza" })).success).toBe(false);
  });

  it("valida la cantidad ofrecida y el identificador de solicitud", () => {
    expect(parseDonationOfferForm(makeForm({ requestId: "97000000-0000-4000-8000-000000000001", quantity: "2", note: "Puedo coordinar la entrega." })).success).toBe(true);
    expect(parseDonationOfferForm(makeForm({ requestId: "mal", quantity: "0", note: "" })).success).toBe(false);
  });
});
