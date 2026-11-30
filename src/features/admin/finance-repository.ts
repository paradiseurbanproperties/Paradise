import "server-only";

import { getAdminAal2Context } from "@/features/admin/authorization";
import { mexicoCityDateStartUtc, mexicoCityDayAfterStartUtc } from "@/features/search/dates";
import { adminFinanceReportSchema, type AdminFinanceFilters } from "@/features/admin/finance-schema";

export async function getAdminFinanceReport(
  filters: AdminFinanceFilters,
  options: { limit?: number; offset?: number } = {},
) {
  const context = await getAdminAal2Context();
  if (!context.user || !context.isAdmin || !context.isAal2) {
    return { authorized: false as const, error: false as const, report: null };
  }

  const limit = options.limit ?? 25;
  const offset = options.offset ?? (filters.page - 1) * 25;
  const { data, error } = await context.supabase.rpc("admin_finance_report", {
    p_from_utc: mexicoCityDateStartUtc(filters.from),
    p_to_exclusive_utc: mexicoCityDayAfterStartUtc(filters.to),
    p_status: filters.status || undefined,
    p_channel: filters.channel || undefined,
    p_category_id: filters.category || undefined,
    p_query: filters.q || undefined,
    p_limit: limit,
    p_offset: offset,
  });

  if (error) return { authorized: true as const, error: true as const, report: null };
  const parsed = adminFinanceReportSchema.safeParse(data);
  if (!parsed.success) return { authorized: true as const, error: true as const, report: null };
  return { authorized: true as const, error: false as const, report: parsed.data };
}
