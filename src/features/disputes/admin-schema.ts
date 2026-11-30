import { z } from "zod";

export const disputeResolutionLabels = {
  agreement_recorded: "Acuerdo registrado entre las partes",
  resolved_externally: "Resuelto fuera de Paradise",
  insufficient_information: "Información insuficiente",
  outside_scope: "Fuera del alcance de Paradise",
} as const;

export const adminDisputeQueueSchema = z.object({
  total: z.string().regex(/^(0|[1-9]\d*)$/),
  items: z.array(z.object({
    disputeId: z.uuid(),
    transactionId: z.uuid(),
    reasonCode: z.enum(["item_not_received", "not_as_described", "payment_issue", "other"]),
    details: z.string(),
    openedAt: z.iso.datetime({ offset: true }),
    itemTitle: z.string(),
  })),
});

export const resolveDisputeSchema = z.object({
  disputeId: z.uuid(),
  resolutionCode: z.enum(["agreement_recorded", "resolved_externally", "insufficient_information", "outside_scope"]),
});
