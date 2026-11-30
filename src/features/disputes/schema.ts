import { z } from "zod";

export const disputeReasonLabels = {
  item_not_received: "Artículo no recibido",
  not_as_described: "Artículo distinto a lo acordado",
  payment_issue: "Problema con el pago simulado",
  other: "Otro problema",
} as const;

const disputeReasonSchema = z.enum(["item_not_received", "not_as_described", "payment_issue", "other"]);

export const openDisputeSchema = z.object({
  transactionId: z.uuid(),
  reasonCode: disputeReasonSchema,
  details: z.string().trim().min(20).max(1000),
});

export const disputeListSchema = z.array(z.object({
  disputeId: z.uuid(),
  transactionId: z.uuid(),
  reasonCode: disputeReasonSchema,
  details: z.string(),
  status: z.enum(["open", "resolved", "rejected"]),
  openedAt: z.iso.datetime({ offset: true }),
  resolvedAt: z.iso.datetime({ offset: true }).nullable(),
  resolutionCode: z.string().nullable(),
}));
