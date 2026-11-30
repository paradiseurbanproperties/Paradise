import "server-only";

import { getAdminAal2Context } from "@/features/admin/authorization";
import { adminDashboardSummarySchema } from "@/features/admin/dashboard-schema";

export async function getAdminDashboardSummary(periodDays: number) {
  const context = await getAdminAal2Context();
  if (!context.user || !context.isAdmin || !context.isAal2) {
    return { authorized: false as const, error: false as const, summary: null };
  }

  const { data, error } = await context.supabase.rpc("admin_dashboard_summary", {
    p_days: periodDays,
  });
  if (error) return { authorized: true as const, error: true as const, summary: null };

  const parsed = adminDashboardSummarySchema.safeParse(data);
  if (!parsed.success) return { authorized: true as const, error: true as const, summary: null };
  return { authorized: true as const, error: false as const, summary: parsed.data };
}
