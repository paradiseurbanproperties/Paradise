import { z } from "zod";

export const deletionRequestSchema = z.object({
  requestId: z.uuid(),
  status: z.enum(["pending", "processing", "cancelled", "completed", "rejected"]),
  requestedAt: z.iso.datetime({ offset: true }),
  resolvedAt: z.iso.datetime({ offset: true }).nullable(),
});

export const accountClosureBeginSchema = z.object({
  requestId: z.uuid(),
  userId: z.uuid(),
  status: z.literal("processing"),
});
