import "server-only";

import type { createSupabaseServerClient } from "@/lib/supabase/server";
import { getAdminAal2Context, hasAdminPermission } from "@/features/admin/authorization";
import type { Database } from "@/types/database.types";

type ConversationModerationReport = Database["public"]["Functions"]["admin_open_conversation_reports"]["Returns"][number];

export async function getOpenConversationReportsForModeration() {
  const context = await getAdminAal2Context();
  if (!context.user || !hasAdminPermission(context, "moderation") || !context.isAal2) {
    return { authorized: false, error: false, reports: [] as ConversationModerationReport[] };
  }

  const reports = await queryReports(context.supabase);
  return { authorized: true, error: !reports, reports: reports ?? [] };
}

async function queryReports(supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>) {
  const { data, error } = await supabase.rpc("admin_open_conversation_reports");
  return error ? null : data;
}
