"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getAdminAal2Context, hasAdminPermission } from "@/features/admin/authorization";

const resolutionSchema = z.object({
  reportId: z.string().uuid(),
  resolutionCode: z.enum(["reviewed", "action_taken", "dismissed"]),
});

export async function moderateConversationReportAction(formData: FormData): Promise<never> {
  const parsed = resolutionSchema.safeParse({
    reportId: formData.get("reportId"),
    resolutionCode: formData.get("resolutionCode"),
  });
  if (!parsed.success) redirect("/admin/reportes?conversationReview=invalid");

  const context = await getAdminAal2Context();
  if (!context.user) redirect("/iniciar-sesion?next=/admin/reportes");
  if (!hasAdminPermission(context, "moderation")) redirect("/");
  if (!context.isAal2) redirect("/cuenta/seguridad?mfa=required");

  const { data, error } = await context.supabase.rpc("moderate_conversation_report", {
    p_report_id: parsed.data.reportId,
    p_resolution_code: parsed.data.resolutionCode,
  });
  if (error?.code === "22023") redirect("/admin/reportes?conversationReview=stale");
  if (error || data !== true) redirect("/admin/reportes?conversationReview=error");

  revalidatePath("/admin/reportes");
  revalidatePath("/cuenta/reportes");
  redirect("/admin/reportes?conversationReview=saved");
}
