"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getAdminAal2Context, hasAdminPermission } from "@/features/admin/authorization";
import { resolveDisputeSchema } from "./admin-schema";

export async function resolveTransactionDisputeAction(formData: FormData): Promise<never> {
  const parsed = resolveDisputeSchema.safeParse({
    disputeId: formData.get("disputeId"),
    resolutionCode: formData.get("resolutionCode"),
  });
  if (!parsed.success) redirect("/admin/disputas?resultado=invalido");
  const context = await getAdminAal2Context();
  if (!context.user) redirect("/iniciar-sesion?next=/admin/disputas");
  if (!context.isAal2) redirect("/cuenta/seguridad?mfa=required");
  if (!hasAdminPermission(context, "moderation")) redirect("/");

  const { error } = await context.supabase.rpc("admin_resolve_transaction_dispute", {
    p_dispute_id: parsed.data.disputeId,
    p_resolution_code: parsed.data.resolutionCode,
  });
  if (error?.code === "42501" || error?.code === "22023") redirect("/admin/disputas?resultado=no-disponible");
  if (error) redirect("/admin/disputas?resultado=error");
  revalidatePath("/admin/disputas");
  redirect("/admin/disputas?resultado=guardado");
}
