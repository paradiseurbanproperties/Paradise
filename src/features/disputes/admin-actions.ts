"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getAdminAal2Context } from "@/features/admin/authorization";
import { settleDisputeSchema } from "./admin-schema";

export async function settleProtectedPurchaseDisputeAction(formData: FormData): Promise<never> {
  const parsed = settleDisputeSchema.safeParse({
    disputeId: formData.get("disputeId"),
    decision: formData.get("decision"),
  });
  if (!parsed.success) redirect("/admin/disputas?resultado=invalido");
  const context = await getAdminAal2Context();
  if (!context.user) redirect("/iniciar-sesion?next=/admin/disputas");
  if (!context.isAal2) redirect("/cuenta/seguridad?mfa=required");
  if (!context.isAdmin) redirect("/");

  const { error } = await context.supabase.rpc("admin_settle_transaction_dispute", {
    p_dispute_id: parsed.data.disputeId,
    p_decision: parsed.data.decision,
  });
  if (error?.code === "42501" || error?.code === "22023") redirect("/admin/disputas?resultado=no-disponible");
  if (error) redirect("/admin/disputas?resultado=error");
  revalidatePath("/admin/disputas");
  revalidatePath("/admin/finanzas");
  revalidatePath("/cuenta/operaciones");
  redirect(`/admin/disputas?resultado=${parsed.data.decision === "release" ? "liberado" : "reembolsado"}`);
}
