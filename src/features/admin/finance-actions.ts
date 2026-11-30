"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getAdminAal2Context } from "@/features/admin/authorization";
import {
  adminCommissionRateFormSchema,
  adminCommissionRateResultSchema,
} from "@/features/admin/finance-schema";

export async function setAdminCommissionRateAction(formData: FormData): Promise<never> {
  const parsed = adminCommissionRateFormSchema.safeParse({
    rate: formData.get("rate"),
    clientRequestId: formData.get("clientRequestId"),
  });
  if (!parsed.success) redirect("/admin/finanzas?change=invalid");

  const context = await getAdminAal2Context();
  if (!context.user || !context.isAdmin) redirect("/iniciar-sesion?next=/admin/finanzas");
  if (!context.isAal2) redirect("/cuenta/seguridad?mfa=required");

  const { data, error } = await context.supabase.rpc("admin_set_commission_rate", {
    p_rate_bps: parsed.data.rateBps,
    p_client_request_id: parsed.data.clientRequestId,
  });
  if (error?.code === "42501") redirect("/admin/finanzas?change=forbidden");
  if (error?.code === "22023") redirect("/admin/finanzas?change=invalid");
  if (error?.code === "55000") redirect("/admin/finanzas?change=conflict");

  const result = adminCommissionRateResultSchema.safeParse(data);
  if (error || !result.success) redirect("/admin/finanzas?change=error");

  revalidatePath("/admin");
  revalidatePath("/admin/finanzas");
  revalidatePath("/admin/auditoria");
  redirect(`/admin/finanzas?change=${result.data.changed ? "saved" : "unchanged"}`);
}
