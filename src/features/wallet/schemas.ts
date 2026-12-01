import { z } from "zod";

const maxAmountMinor = 999_999_999_999;

const amountMxnSchema = z.string()
  .trim()
  .regex(/^\d{1,10}(?:\.\d{1,2})?$/, "Escribe un importe con hasta dos decimales.")
  .transform((value, context) => {
    const [whole, fraction = ""] = value.split(".");
    const minorUnits = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
    if (!Number.isSafeInteger(minorUnits) || minorUnits < 1 || minorUnits > maxAmountMinor) {
      context.addIssue({ code: "custom", message: "El importe debe ser mayor que cero y estar dentro del límite permitido." });
      return z.NEVER;
    }
    return minorUnits;
  });

export const requestWalletTransferSchema = z.object({
  amountMxn: amountMxnSchema,
  clientRequestId: z.string().uuid(),
});

export const walletTransferActionSchema = z.object({
  transferRequestId: z.string().uuid(),
});

export function parseRequestWalletTransferFormData(formData: FormData) {
  return requestWalletTransferSchema.safeParse({
    amountMxn: formData.get("amountMxn"),
    clientRequestId: formData.get("clientRequestId"),
  });
}

export function parseWalletTransferActionFormData(formData: FormData) {
  return walletTransferActionSchema.safeParse({
    transferRequestId: formData.get("transferRequestId"),
  });
}
