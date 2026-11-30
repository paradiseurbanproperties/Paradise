import { z } from "zod";

export const disputeNotificationSchema = z.array(z.object({
  notificationId: z.uuid(),
  disputeId: z.uuid(),
  eventCode: z.enum(["opened", "resolved", "rejected"]),
  itemTitle: z.string(),
  createdAt: z.iso.datetime({ offset: true }),
  readAt: z.iso.datetime({ offset: true }).nullable(),
}));
