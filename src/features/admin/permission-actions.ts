"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getAdminAal2Context } from "@/features/admin/authorization";
import {
  adminPermissionActionResultSchema,
  adminPermissionAssignmentFormSchema,
} from "@/features/admin/permission-schema";

export async function setAdminUserPermissionAction(formData: FormData): Promise<never> {
  const parsed = adminPermissionAssignmentFormSchema.safeParse({
    userId: formData.get("userId"),
    permission: formData.get("permission"),
    granted: formData.get("granted"),
    reasonCode: formData.get("reasonCode"),
    q: formData.get("q") ?? undefined,
  });
  if (!parsed.success) redirect("/admin/permisos?change=invalid");

  const context = await getAdminAal2Context();
  if (!context.user || !context.isAdmin) redirect("/iniciar-sesion?next=/admin/permisos");
  if (!context.isAal2) redirect("/cuenta/seguridad?mfa=required");

  const { data, error } = await context.supabase.rpc("admin_set_user_permission", {
    p_subject_user_id: parsed.data.userId,
    p_permission_code: parsed.data.permission,
    p_granted: parsed.data.granted,
    p_reason_code: parsed.data.reasonCode,
  });
  if (error?.code === "42501") redirect("/admin/permisos?change=conflict");
  if (error?.code === "22023") redirect("/admin/permisos?change=invalid");
  const result = adminPermissionActionResultSchema.safeParse(data);
  if (error || !result.success) redirect("/admin/permisos?change=error");

  revalidatePath("/admin/permisos");
  revalidatePath("/admin/auditoria");
  const destination = new URLSearchParams({ change: result.data.changed ? "saved" : "unchanged" });
  if (parsed.data.q) destination.set("q", parsed.data.q);
  redirect(`/admin/permisos?${destination.toString()}`);
}
