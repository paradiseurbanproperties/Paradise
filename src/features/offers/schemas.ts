import { z } from "zod";

const maxAmountMinor = 999_999_999_999;

export const amountMxnSchema = z.string()
  .trim()
  .regex(/^\d{1,10}(?:\.\d{1,2})?$/, "Escribe un importe con hasta dos decimales.")
  .transform((value, context) => {
    const [whole, fraction = ""] = value.split(".");
    // The business maximum is below Number.MAX_SAFE_INTEGER, so these are exact integer units.
    const minorUnits = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
    if (minorUnits > maxAmountMinor) {
      context.addIssue({ code: "custom", message: "El importe excede el máximo permitido." });
      return z.NEVER;
    }
    return Number(minorUnits);
  });

export const createOfferSchema = z.object({
  conversationId: z.string().uuid(),
  amountMxn: amountMxnSchema,
  clientRequestId: z.string().uuid(),
  parentOfferId: z.union([z.literal(""), z.string().uuid()]).transform((value) => value || null),
});

export const respondToOfferSchema = z.object({
  offerId: z.string().uuid(),
  action: z.enum(["accept", "reject", "withdraw"]),
});

export const closeListingExternallySchema = z.object({
  listingId: z.string().uuid(),
  amountMxn: amountMxnSchema,
  clientRequestId: z.string().uuid(),
});

export const cancelTransactionSchema = z.object({
  transactionId: z.string().uuid(),
});

export function parseCreateOfferFormData(formData: FormData) {
  return createOfferSchema.safeParse({
    conversationId: formData.get("conversationId"),
    amountMxn: formData.get("amountMxn"),
    clientRequestId: formData.get("clientRequestId"),
    parentOfferId: formData.get("parentOfferId") ?? "",
  });
}

export function parseRespondToOfferFormData(formData: FormData) {
  return respondToOfferSchema.safeParse({
    offerId: formData.get("offerId"),
    action: formData.get("action"),
  });
}

export function parseExternalCloseFormData(formData: FormData) {
  return closeListingExternallySchema.safeParse({
    listingId: formData.get("listingId"),
    amountMxn: formData.get("amountMxn"),
    clientRequestId: formData.get("clientRequestId"),
  });
}

export function parseCancelTransactionFormData(formData: FormData) {
  return cancelTransactionSchema.safeParse({
    transactionId: formData.get("transactionId"),
  });
}
