import "server-only";

import type { Database } from "@/types/database.types";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type NotificationSummary = Database["public"]["Functions"]["list_my_notifications"]["Returns"][number];

export async function getMyNotifications(): Promise<NotificationSummary[]> {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return [];

  const { data, error } = await supabase.rpc("list_my_notifications", { p_limit: 100 });
  if (error || !data) throw new Error("No fue posible cargar tus notificaciones.");
  return data;
}

export async function getMyUnreadNotificationCount(userId: string): Promise<number> {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user || user.id !== userId) return 0;

  const { count, error } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .is("read_at", null);
  if (error) throw new Error("No fue posible consultar tus notificaciones sin leer.");
  return count ?? 0;
}
