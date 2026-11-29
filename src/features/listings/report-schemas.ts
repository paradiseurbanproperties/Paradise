import { z } from "zod";

export const listingReportReasonCodes = [
  "prohibited_item",
  "counterfeit",
  "misleading_listing",
  "unsafe_item",
  "other",
] as const;

export const listingReportReasons: Record<(typeof listingReportReasonCodes)[number], string> = {
  prohibited_item: "Artículo prohibido",
  counterfeit: "Posible artículo falsificado",
  misleading_listing: "Información engañosa",
  unsafe_item: "Artículo potencialmente inseguro",
  other: "Otro motivo",
};

export const listingReportResolutionCodes = [
  "listing_removed",
  "no_violation",
  "already_unavailable",
] as const;

export const listingReportResolutions: Record<(typeof listingReportResolutionCodes)[number], string> = {
  listing_removed: "Retirar publicación",
  no_violation: "No se encontró una infracción",
  already_unavailable: "La publicación ya no está disponible",
};

export const listingReportInputSchema = z.object({
  listingId: z.string().uuid(),
  reasonCode: z.enum(listingReportReasonCodes),
  details: z.string().trim().max(1200),
}).superRefine((input, context) => {
  if (input.reasonCode === "other" && input.details.length < 20) {
    context.addIssue({
      code: "custom",
      path: ["details"],
      message: "Describe el motivo con al menos 20 caracteres.",
    });
  }
});

export function parseListingReportFormData(formData: FormData) {
  return listingReportInputSchema.safeParse({
    listingId: formData.get("listingId"),
    reasonCode: formData.get("reasonCode"),
    details: formData.get("details") ?? "",
  });
}
