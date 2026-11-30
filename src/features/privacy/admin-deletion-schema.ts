import { z } from "zod";

export const adminDeletionQueueSchema = z.object({
  total: z.string().regex(/^(0|[1-9]\d*)$/),
  items: z.array(z.object({
    requestId: z.uuid(),
    requestedAt: z.iso.datetime({ offset: true }),
    status: z.enum(["pending", "processing"]),
    username: z.string(),
    displayName: z.string(),
  })),
});
