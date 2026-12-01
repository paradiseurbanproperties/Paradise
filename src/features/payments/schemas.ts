import { z } from "zod";

export const simulatedPaymentScenarioSchema = z.enum([
  "success",
  "declined",
  "pending",
  "cancelled",
  "provider_error",
]);

export const simulatedPaymentSchema = z.object({
  transactionId: z.string().uuid(),
  clientRequestId: z.string().uuid(),
  scenario: simulatedPaymentScenarioSchema,
});

export const refundSchema = z.object({
  transactionId: z.string().uuid(),
  clientRequestId: z.string().uuid(),
});

export const transactionActionSchema = z.object({
  transactionId: z.string().uuid(),
  returnTo: z.enum(["history"]).optional(),
});

export const protectedPaymentSchema = z.object({
  transactionId: z.string().uuid(),
  clientRequestId: z.string().uuid(),
});

export const protectedCheckoutSchema = z.object({
  listingId: z.string().uuid(),
  expectedPriceMxnMinor: z.coerce.number().int().min(0).max(999_999_999_999),
  clientRequestId: z.string().uuid(),
});

export type SimulatedPaymentScenario = z.infer<typeof simulatedPaymentScenarioSchema>;

export function parseSimulatedPaymentFormData(formData: FormData) {
  return simulatedPaymentSchema.safeParse({
    transactionId: formData.get("transactionId"),
    clientRequestId: formData.get("clientRequestId"),
    scenario: formData.get("scenario"),
  });
}

export function parseRefundFormData(formData: FormData) {
  return refundSchema.safeParse({
    transactionId: formData.get("transactionId"),
    clientRequestId: formData.get("clientRequestId"),
  });
}

export function parseTransactionActionFormData(formData: FormData) {
  return transactionActionSchema.safeParse({
    transactionId: formData.get("transactionId"),
    ...(formData.get("returnTo") === "history" ? { returnTo: "history" } : {}),
  });
}

export function parseProtectedPaymentFormData(formData: FormData) {
  return protectedPaymentSchema.safeParse({
    transactionId: formData.get("transactionId"),
    clientRequestId: formData.get("clientRequestId"),
  });
}

export function parseProtectedCheckoutFormData(formData: FormData) {
  return protectedCheckoutSchema.safeParse({
    listingId: formData.get("listingId"),
    expectedPriceMxnMinor: formData.get("expectedPriceMxnMinor"),
    clientRequestId: formData.get("clientRequestId"),
  });
}
