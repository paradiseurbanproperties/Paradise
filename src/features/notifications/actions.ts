"use server";

import { revalidatePath } from "next/cache";
import { notificationIdSchema } from "@/features/notifications/schemas";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function markNotificationReadAction(formData: FormData): Promise<void> {
  const parsedId = notificationIdSchema.safeParse(formData.get("notificationId"));
  if (!parsedId.success) return;

  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return;

  const { error } = await supabase.rpc("mark_notifications_read", {
    p_notification_ids: [parsedId.data],
  });
  if (error) return;

  revalidatePath("/cuenta/notificaciones");
  revalidatePath("/cuenta");
}
