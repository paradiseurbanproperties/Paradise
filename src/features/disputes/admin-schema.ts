import { z } from "zod";

export const adminDisputeQueueSchema = z.object({
  total: z.string().regex(/^(0|[1-9]\d*)$/),
  items: z.array(z.object({
    disputeId: z.uuid(),
    transactionId: z.uuid(),
    reasonCode: z.enum(["item_not_received", "not_as_described", "payment_issue", "other"]),
    details: z.string(),
    openedAt: z.iso.datetime({ offset: true }),
    itemTitle: z.string(),
    transactionStatus: z.enum([
      "pending_payment", "cancelled", "externally_closed", "paid", "awaiting_delivery",
      "delivered", "completed", "refunded",
    ]),
    amountMxnMinor: z.number().int().nonnegative(),
    currency: z.literal("MXN"),
  })),
});

export const settleDisputeSchema = z.object({
  disputeId: z.uuid(),
  decision: z.enum(["release", "refund"]),
});
