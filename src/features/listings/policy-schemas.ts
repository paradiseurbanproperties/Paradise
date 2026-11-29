import { z } from "zod";

export const listingTransitionInputSchema = z.object({
  listingId: z.string().uuid(),
  action: z.enum(["submit_for_review", "pause", "archive"]),
  policyAccepted: z.boolean(),
}).superRefine((input, context) => {
  if (input.action === "submit_for_review" && !input.policyAccepted) {
    context.addIssue({
      code: "custom",
      path: ["policyAccepted"],
      message: "Debes aceptar la Política de publicaciones antes de enviar el artículo.",
    });
  }
});

export function parseListingTransitionFormData(formData: FormData) {
  return listingTransitionInputSchema.safeParse({
    listingId: formData.get("listingId"),
    action: formData.get("action"),
    policyAccepted: formData.get("policyAccepted") === "on",
  });
}
