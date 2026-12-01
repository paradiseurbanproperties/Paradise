import { z } from "zod";

const maxPriceMinorUnits = 999_999_999_999;
const moneyPattern = /^(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?$/;

export const physicalConditions = ["new", "like_new", "good", "fair", "for_parts"] as const;
export const circularityTypes = ["reused", "restored", "refurbished", "recycled_material", "reusable_material"] as const;
export const deliveryOptions = ["pickup", "shipping", "local_delivery"] as const;

function toMinorUnits(value: string): number | null {
  if (!moneyPattern.test(value)) return null;
  const [whole, fraction = ""] = value.split(".");
  const minorUnits = Number(`${whole.replace(/,/g, "")}${fraction.padEnd(2, "0")}`);
  return Number.isSafeInteger(minorUnits) ? minorUnits : null;
}

const priceSchema = z.string()
  .trim()
  .refine((value) => {
    const amount = toMinorUnits(value);
    return amount !== null && amount <= maxPriceMinorUnits;
  }, "Ingresa un precio válido de hasta $9,999,999,999.99 MXN.");

const approximateLocationSchema = z.object({
  latitude: z.string().trim().regex(/^-?\d{1,2}(?:\.\d{1,2})?$/, "La latitud debe tener hasta dos decimales.").transform(Number)
    .refine((value) => value >= -90 && value <= 90, "La latitud está fuera de rango."),
  longitude: z.string().trim().regex(/^-?\d{1,3}(?:\.\d{1,2})?$/, "La longitud debe tener hasta dos decimales.").transform(Number)
    .refine((value) => value >= -180 && value <= 180, "La longitud está fuera de rango."),
});

const listingFieldsSchema = z.object({
  categoryId: z.string().uuid("Selecciona una categoría válida."),
  title: z.string().trim().min(3, "El título debe tener al menos 3 caracteres.").max(100),
  description: z.string().trim().min(20, "Agrega una descripción de al menos 20 caracteres.").max(5000),
  brand: z.string().trim().max(80),
  physicalCondition: z.enum(physicalConditions),
  circularityType: z.enum(circularityTypes),
  priceMxn: priceSchema,
  weightGrams: z.string().trim().regex(/^\d{0,7}$/, "Ingresa el peso en gramos usando números enteros."),
  wholesaleMinQuantity: z.string().trim().regex(/^\d{0,7}$/),
  wholesalePriceMxn: z.string().trim(),
  isWholesale: z.boolean(),
  municipality: z.string().trim().max(120),
  state: z.string().trim().max(120),
  deliveryOptions: z.array(z.enum(deliveryOptions)).min(1, "Selecciona al menos una opción de entrega.").max(3)
    .refine((values) => new Set(values).size === values.length, "No repitas una opción de entrega."),
  isPriceNegotiable: z.boolean(),
}).superRefine((fields, context) => {
  if (fields.weightGrams) {
    const weight = Number(fields.weightGrams);
    if (!Number.isSafeInteger(weight) || weight < 1 || weight > 2_500_000) {
      context.addIssue({ code: "custom", path: ["weightGrams"], message: "El peso debe estar entre 1 y 2,500,000 gramos." });
    }
  }
  if (fields.isWholesale) {
    const minimum = Number(fields.wholesaleMinQuantity);
    const wholesalePrice = toMinorUnits(fields.wholesalePriceMxn);
    const regularPrice = toMinorUnits(fields.priceMxn);
    if (!Number.isSafeInteger(minimum) || minimum < 2 || minimum > 1_000_000) {
      context.addIssue({ code: "custom", path: ["wholesaleMinQuantity"], message: "Indica un mínimo entre 2 y 1,000,000 unidades." });
    }
    if (wholesalePrice === null || wholesalePrice > (regularPrice ?? 0)) {
      context.addIssue({ code: "custom", path: ["wholesalePriceMxn"], message: "El precio de mayoreo debe ser válido y menor o igual al precio individual." });
    }
  }
});

export const listingInputSchema = listingFieldsSchema.transform((fields) => ({
  category_id: fields.categoryId,
  title: fields.title,
  description: fields.description,
  brand: fields.brand || null,
  physical_condition: fields.physicalCondition,
  circularity_type: fields.circularityType,
  price_mxn_minor: toMinorUnits(fields.priceMxn) ?? 0,
  weight_grams: fields.weightGrams ? Number(fields.weightGrams) : null,
  municipality: fields.municipality || null,
  state: fields.state || null,
  delivery_options: fields.deliveryOptions,
  is_price_negotiable: fields.isPriceNegotiable,
  wholesale_min_quantity: fields.isWholesale ? Number(fields.wholesaleMinQuantity) : null,
  wholesale_price_mxn_minor: fields.isWholesale ? toMinorUnits(fields.wholesalePriceMxn) : null,
}));

function readText(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export function parseListingFormData(formData: FormData) {
  const options = formData.getAll("deliveryOptions").filter((value): value is string => typeof value === "string");
  return listingInputSchema.safeParse({
    categoryId: readText(formData, "categoryId"),
    title: readText(formData, "title"),
    description: readText(formData, "description"),
    brand: readText(formData, "brand"),
    physicalCondition: readText(formData, "physicalCondition"),
    circularityType: readText(formData, "circularityType"),
    priceMxn: readText(formData, "priceMxn"),
    weightGrams: readText(formData, "weightGrams"),
    municipality: readText(formData, "municipality"),
    state: readText(formData, "state"),
    deliveryOptions: options.length ? options : ["pickup"],
    isPriceNegotiable: formData.get("isPriceNegotiable") === "on",
    isWholesale: formData.get("isWholesale") === "on",
    wholesaleMinQuantity: readText(formData, "wholesaleMinQuantity"),
    wholesalePriceMxn: readText(formData, "wholesalePriceMxn"),
  });
}

export function parseListingApproximateLocation(formData: FormData) {
  const latitude = readText(formData, "approximateLatitude");
  const longitude = readText(formData, "approximateLongitude");
  if (!latitude && !longitude) return { success: true as const, data: null };
  if (!latitude || !longitude) return { success: false as const };
  return approximateLocationSchema.safeParse({ latitude, longitude });
}

export type ListingInput = z.output<typeof listingInputSchema>;
