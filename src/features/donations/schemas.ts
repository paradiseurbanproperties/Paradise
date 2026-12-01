import { z } from "zod";

export const organizationTypes = ["school", "nonprofit", "public_institution", "community"] as const;
export const donationMaterialTypes = ["school_supplies", "electronics", "furniture", "books", "recyclables", "organic_waste", "other"] as const;
export const donationUnits = ["pieza", "kg", "g", "litro", "paquete", "otro"] as const;

const text = (min: number, max: number) => z.string().trim().min(min).max(max);

export const organizationSchema = z.object({
  name: text(2, 120),
  organizationType: z.enum(organizationTypes),
  website: z.union([z.literal(""), z.url().max(300).refine((value) => /^https?:\/\//i.test(value), "Usa un sitio web que comience con http:// o https://.")]).optional().default(""),
  municipality: text(2, 120),
  state: text(2, 120),
});

export const donationRequestSchema = z.object({
  title: text(5, 120),
  description: text(20, 2000),
  materialType: z.enum(donationMaterialTypes),
  quantity: z.coerce.number().positive().max(1_000_000_000),
  unit: z.enum(donationUnits),
}).superRefine((value, context) => {
  if (value.materialType === "organic_waste" && value.unit !== "kg" && value.unit !== "g") {
    context.addIssue({ code: "custom", path: ["unit"], message: "Para residuos orgánicos usa kilogramos o gramos." });
  }
});

export const donationOfferSchema = z.object({
  requestId: z.string().uuid(),
  quantity: z.coerce.number().positive().max(1_000_000_000),
  note: z.string().trim().max(1000).optional().default(""),
});

export function parseOrganizationForm(formData: FormData) {
  return organizationSchema.safeParse({
    name: formData.get("name"),
    organizationType: formData.get("organizationType"),
    website: formData.get("website") ?? "",
    municipality: formData.get("municipality"),
    state: formData.get("state"),
  });
}

export function parseDonationRequestForm(formData: FormData) {
  return donationRequestSchema.safeParse({
    title: formData.get("title"),
    description: formData.get("description"),
    materialType: formData.get("materialType"),
    quantity: formData.get("quantity"),
    unit: formData.get("unit"),
  });
}

export function parseDonationOfferForm(formData: FormData) {
  return donationOfferSchema.safeParse({
    requestId: formData.get("requestId"),
    quantity: formData.get("quantity"),
    note: formData.get("note") ?? "",
  });
}
