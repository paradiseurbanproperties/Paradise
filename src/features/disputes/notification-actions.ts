"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function markDisputeNotificationReadAction(formData: FormData): Promise<void> {
  const parsed = z.uuid().safeParse(formData.get("notificationId"));
  if (!parsed.success) return;
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return;
  const { error } = await supabase.rpc("mark_my_dispute_notification_read", {
    p_notification_id: parsed.data,
  });
  if (error) return;
  revalidatePath("/cuenta/notificaciones");
  revalidatePath("/cuenta");
}
