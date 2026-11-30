"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getAdminAal2Context, hasAdminPermission } from "@/features/admin/authorization";
import { adminAccountStatusFormSchema } from "@/features/admin/account-schema";

export async function setAdminAccountStatusAction(formData: FormData): Promise<never> {
  const parsed = adminAccountStatusFormSchema.safeParse({
    userId: formData.get("userId"),
    status: formData.get("status"),
    reasonCode: formData.get("reasonCode"),
  });
  if (!parsed.success) redirect("/admin/usuarios?change=invalid");

  const context = await getAdminAal2Context();
  if (!context.user) redirect("/iniciar-sesion?next=/admin/usuarios");
  if (!hasAdminPermission(context, "accounts")) redirect("/");
  if (!context.isAal2) redirect("/cuenta/seguridad?mfa=required");

  const { data, error } = await context.supabase.rpc("admin_set_account_status", {
    p_subject_user_id: parsed.data.userId,
    p_new_status: parsed.data.status,
    p_reason_code: parsed.data.reasonCode,
  });
  if (error?.code === "42501" || error?.code === "55000") {
    redirect("/admin/usuarios?change=conflict");
  }
  if (error?.code === "22023") redirect("/admin/usuarios?change=invalid");
  if (error || !data || typeof data !== "object" || !("changed" in data)) {
    redirect("/admin/usuarios?change=error");
  }

  const changed = data.changed === true;
  revalidatePath("/admin/usuarios");
  revalidatePath("/admin/auditoria");
  revalidatePath("/admin");
  redirect(`/admin/usuarios?change=${changed ? "saved" : "unchanged"}`);
}
