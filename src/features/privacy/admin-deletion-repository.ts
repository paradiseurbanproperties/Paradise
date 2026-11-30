import "server-only";

import { getAdminAal2Context, hasAdminPermission } from "@/features/admin/authorization";
import { adminDeletionQueueSchema } from "./admin-deletion-schema";

export async function getAdminDeletionQueue(page: number) {
  const context = await getAdminAal2Context();
  if (!context.user || !context.isAal2 || !hasAdminPermission(context, "accounts")) {
    return { authorized: false as const, queue: null, error: false };
  }
  const { data, error } = await context.supabase.rpc("admin_list_account_deletion_requests", {
    p_limit: 25,
    p_offset: (page - 1) * 25,
  });
  const parsed = error ? null : adminDeletionQueueSchema.safeParse(data);
  return { authorized: true as const, queue: parsed?.success ? parsed.data : null, error: !parsed?.success };
}
