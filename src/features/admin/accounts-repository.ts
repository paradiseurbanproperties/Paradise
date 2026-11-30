import "server-only";

import { getAdminAal2Context, hasAdminPermission } from "@/features/admin/authorization";
import {
  adminAccountDirectorySchema,
  adminAuditPageSchema,
} from "@/features/admin/account-schema";

export async function getAdminAccounts(query: string, status: string | null, offset: number) {
  const context = await getAdminAal2Context();
  if (!context.user || !hasAdminPermission(context, "accounts") || !context.isAal2) {
    return { authorized: false as const, error: false as const, data: null };
  }

  const { data, error } = await context.supabase.rpc("admin_list_accounts", {
    ...(query ? { p_query: query } : {}),
    ...(status ? { p_status: status } : {}),
    p_limit: 25,
    p_offset: offset,
  });
  if (error) return { authorized: true as const, error: true as const, data: null };

  const parsed = adminAccountDirectorySchema.safeParse(data);
  if (!parsed.success) return { authorized: true as const, error: true as const, data: null };
  return { authorized: true as const, error: false as const, data: parsed.data };
}

export async function getAdminAuditEvents(offset: number) {
  const context = await getAdminAal2Context();
  if (!context.user || !hasAdminPermission(context, "accounts") || !context.isAal2) {
    return { authorized: false as const, error: false as const, data: null };
  }

  const { data, error } = await context.supabase.rpc("admin_recent_audit_events", {
    p_limit: 50,
    p_offset: offset,
  });
  if (error) return { authorized: true as const, error: true as const, data: null };

  const parsed = adminAuditPageSchema.safeParse(data);
  if (!parsed.success) return { authorized: true as const, error: true as const, data: null };
  return { authorized: true as const, error: false as const, data: parsed.data };
}
