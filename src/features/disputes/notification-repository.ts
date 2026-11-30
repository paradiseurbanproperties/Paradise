import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { disputeNotificationSchema } from "./notification-schema";

export async function getMyDisputeNotifications() {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return [];
  const { data, error } = await supabase.rpc("get_my_dispute_notifications");
  const parsed = error ? null : disputeNotificationSchema.safeParse(data);
  if (!parsed?.success) throw new Error("No fue posible cargar los avisos de disputas.");
  return parsed.data;
}

export async function getMyUnreadDisputeNotificationCount() {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return 0;
  const { data, error } = await supabase.rpc("get_my_unread_dispute_notification_count");
  if (error || typeof data !== "number") throw new Error("No fue posible contar los avisos de disputas.");
  return data;
}
