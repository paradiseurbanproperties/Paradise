"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getAdminAal2Context, hasAdminPermission } from "@/features/admin/authorization";
import { completeAccountClosure } from "./account-closure-service";

export async function retryAccountClosureAction(formData: FormData) {
  const context = await getAdminAal2Context();
  if (!context.user || !context.isAal2 || !hasAdminPermission(context, "accounts")) {
    redirect("/iniciar-sesion?next=/admin/eliminaciones");
  }
  const parsedId = z.uuid().safeParse(formData.get("requestId"));
  if (!parsedId.success) redirect("/admin/eliminaciones?estado=error");
  const { data, error } = await context.supabase.rpc("admin_get_account_closure_subject", {
    p_request_id: parsedId.data,
  });
  const parsedTarget = error ? null : z.object({ userId: z.uuid() }).safeParse(data);
  if (!parsedTarget?.success || parsedTarget.data.userId === context.user.id) {
    redirect("/admin/eliminaciones?estado=no-disponible");
  }
  const result = await completeAccountClosure(parsedId.data, parsedTarget.data.userId, context.user.id);
  revalidatePath("/admin/eliminaciones");
  redirect(`/admin/eliminaciones?estado=${result.success ? "procesada" : "error"}`);
}
