import { describe, expect, it } from "vitest";
import { parseMarketplaceFilters } from "@/features/search/schemas";

describe("parseMarketplaceFilters", () => {
  it("converts price values to integer MXN minor units and reads supported filters", () => {
    const parsed = parseMarketplaceFilters({ q: " bicicleta ", min: "1250.50", max: "2000", verified: "1", sort: "price_asc", page: "2" });
    expect(parsed).toEqual({
      invalid: false,
      filters: {
        query: "bicicleta",
        minPriceMinor: 125050,
        maxPriceMinor: 200000,
        verifiedOnly: true,
        sort: "price_asc",
        municipality: "",
        state: "",
        page: 2,
      },
    });
  });

  it("rejects unsafe query shape and resets to a bounded default", () => {
    const parsed = parseMarketplaceFilters({ q: "x".repeat(101), page: "999" });
    expect(parsed.invalid).toBe(true);
    expect(parsed.filters).toMatchObject({ query: "", page: 1, verifiedOnly: false, sort: "newest" });
  });

  it("rejects inverted price ranges instead of issuing a misleading query", () => {
    expect(parseMarketplaceFilters({ min: "500", max: "499" }).invalid).toBe(true);
  });

  it("uses only the first occurrence of repeated query parameters", () => {
    const parsed = parseMarketplaceFilters({ q: ["mesa", "other"], page: ["3", "1"] });
    expect(parsed.filters.query).toBe("mesa");
    expect(parsed.filters.page).toBe(3);
  });
});
