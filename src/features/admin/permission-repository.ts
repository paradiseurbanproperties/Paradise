import "server-only";

import { getAdminAal2Context } from "@/features/admin/authorization";
import { adminPermissionAssignmentsSchema } from "@/features/admin/permission-schema";

export async function getAdminPermissionAssignments(query: string, offset: number) {
  const context = await getAdminAal2Context();
  if (!context.user || !context.isAdmin || !context.isAal2) {
    return { authorized: false as const, error: false as const, data: null, actorUserId: null };
  }

  const { data, error } = await context.supabase.rpc("admin_list_permission_assignments", {
    ...(query ? { p_query: query } : {}),
    p_limit: 25,
    p_offset: offset,
  });
  if (error) return { authorized: true as const, error: true as const, data: null, actorUserId: context.user.id };

  const parsed = adminPermissionAssignmentsSchema.safeParse(data);
  if (!parsed.success) return { authorized: true as const, error: true as const, data: null, actorUserId: context.user.id };
  return { authorized: true as const, error: false as const, data: parsed.data, actorUserId: context.user.id };
}
