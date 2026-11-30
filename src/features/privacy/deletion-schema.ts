import { z } from "zod";

export const deletionRequestSchema = z.object({
  requestId: z.uuid(),
  status: z.enum(["pending", "cancelled", "completed", "rejected"]),
  requestedAt: z.iso.datetime({ offset: true }),
  resolvedAt: z.iso.datetime({ offset: true }).nullable(),
});
