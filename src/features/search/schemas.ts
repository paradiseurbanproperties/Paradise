import { z } from "zod";
import { circularityTypes, physicalConditions } from "@/features/listings/schemas";

const maximumPriceMinor = 999_999_999_999;
const pricePattern = /^\d{1,10}(?:\.\d{1,2})?$/;
const filterSchema = z.object({
  q: z.string().trim().max(100),
  category: z.union([z.literal(""), z.string().uuid()]),
  min: z.union([z.literal(""), z.string().regex(pricePattern)]),
  max: z.union([z.literal(""), z.string().regex(pricePattern)]),
  condition: z.union([z.literal(""), z.enum(physicalConditions)]),
  circularity: z.union([z.literal(""), z.enum(circularityTypes)]),
  verified: z.union([z.literal(""), z.literal("1")]),
  sort: z.enum(["newest", "price_asc", "price_desc"]),
  municipality: z.string().trim().max(120),
  state: z.string().trim().max(120),
  from: z.union([z.literal(""), z.iso.date()]),
  to: z.union([z.literal(""), z.iso.date()]),
  page: z.string().regex(/^[1-9]\d{0,2}$/).refine((value) => Number(value) <= 100),
}).superRefine((filters, context) => {
  const min = parsePrice(filters.min);
  const max = parsePrice(filters.max);
  if (min !== undefined && min > maximumPriceMinor) {
    context.addIssue({ code: "custom", path: ["min"], message: "El precio mínimo excede el límite." });
  }
  if (max !== undefined && max > maximumPriceMinor) {
    context.addIssue({ code: "custom", path: ["max"], message: "El precio máximo excede el límite." });
  }
  if (min !== undefined && max !== undefined && min > max) {
    context.addIssue({ code: "custom", path: ["max"], message: "El precio máximo debe ser igual o mayor al mínimo." });
  }
  if (filters.from && filters.to && filters.from > filters.to) {
    context.addIssue({ code: "custom", path: ["to"], message: "La fecha final debe ser igual o posterior a la inicial." });
  }
});

export type MarketplaceFilters = {
  query: string;
  categoryId?: string;
  minPriceMinor?: number;
  maxPriceMinor?: number;
  condition?: (typeof physicalConditions)[number];
  circularity?: (typeof circularityTypes)[number];
  verifiedOnly: boolean;
  sort: "newest" | "price_asc" | "price_desc";
  municipality: string;
  state: string;
  publishedFrom?: string;
  publishedTo?: string;
  page: number;
};

export type MarketplaceSearchParams = Record<string, string | string[] | undefined>;

export function marketplaceFiltersToSearchParams(filters: MarketplaceFilters): Record<string, string> {
  return {
    q: filters.query,
    category: filters.categoryId ?? "",
    min: filters.minPriceMinor === undefined ? "" : (filters.minPriceMinor / 100).toFixed(2),
    max: filters.maxPriceMinor === undefined ? "" : (filters.maxPriceMinor / 100).toFixed(2),
    condition: filters.condition ?? "",
    circularity: filters.circularity ?? "",
    verified: filters.verifiedOnly ? "1" : "",
    sort: filters.sort,
    municipality: filters.municipality,
    state: filters.state,
    from: filters.publishedFrom ?? "",
    to: filters.publishedTo ?? "",
    page: String(filters.page),
  };
}

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

function parsePrice(value: string): number | undefined {
  if (!value) return undefined;
  const [whole, fraction = ""] = value.split(".");
  const minor = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return Number.isSafeInteger(minor) ? minor : Number.POSITIVE_INFINITY;
}

export function parseMarketplaceFilters(params: MarketplaceSearchParams): {
  filters: MarketplaceFilters;
  invalid: boolean;
} {
  const parsed = filterSchema.safeParse({
    q: first(params.q),
    category: first(params.category),
    min: first(params.min),
    max: first(params.max),
    condition: first(params.condition),
    circularity: first(params.circularity),
    verified: first(params.verified),
    sort: first(params.sort) || "newest",
    municipality: first(params.municipality),
    state: first(params.state),
    from: first(params.from),
    to: first(params.to),
    page: first(params.page) || "1",
  });

  if (!parsed.success) {
    return {
      filters: {
        query: "",
        verifiedOnly: false,
        sort: "newest",
        municipality: "",
        state: "",
        page: 1,
      },
      invalid: true,
    };
  }

  return {
    filters: {
      query: parsed.data.q,
      categoryId: parsed.data.category || undefined,
      minPriceMinor: parsePrice(parsed.data.min),
      maxPriceMinor: parsePrice(parsed.data.max),
      condition: parsed.data.condition || undefined,
      circularity: parsed.data.circularity || undefined,
      verifiedOnly: parsed.data.verified === "1",
      sort: parsed.data.sort,
      municipality: parsed.data.municipality,
      state: parsed.data.state,
      publishedFrom: parsed.data.from || undefined,
      publishedTo: parsed.data.to || undefined,
      page: Number(parsed.data.page),
    },
    invalid: false,
  };
}
