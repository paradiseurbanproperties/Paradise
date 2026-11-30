import "server-only";

import { getAdminAal2Context, hasAdminPermission } from "@/features/admin/authorization";
import { adminDisputeQueueSchema } from "./admin-schema";

export async function getAdminDisputeQueue(page: number) {
  const context = await getAdminAal2Context();
  if (!context.user || !context.isAal2 || !hasAdminPermission(context, "moderation")) {
    return { authorized: false as const, queue: null, error: false };
  }
  const { data, error } = await context.supabase.rpc("admin_list_transaction_disputes", {
    p_limit: 25,
    p_offset: (page - 1) * 25,
  });
  const parsed = error ? null : adminDisputeQueueSchema.safeParse(data);
  return { authorized: true as const, queue: parsed?.success ? parsed.data : null, error: !parsed?.success };
}
