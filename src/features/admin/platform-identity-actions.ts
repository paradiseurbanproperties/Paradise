"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { getAdminAal2Context } from "@/features/admin/authorization";
import {
  adminPlatformIdentityFormSchema,
  adminPlatformIdentityMutationResultSchema,
} from "@/features/admin/platform-identity-schema";

export async function savePlatformIdentityAction(formData: FormData): Promise<never> {
  const parsed = adminPlatformIdentityFormSchema.safeParse({
    siteName: formData.get("siteName"),
    tagline: formData.get("tagline"),
    supportEmail: formData.get("supportEmail"),
    clientRequestId: formData.get("clientRequestId"),
  });
  if (!parsed.success) redirect("/admin/configuracion/general?settings=invalid");

  const context = await getAdminAal2Context();
  if (!context.user || !context.isAdmin) redirect("/iniciar-sesion?next=/admin/configuracion/general");
  if (!context.isAal2) redirect("/cuenta/seguridad?mfa=required");

  const { data, error } = await context.supabase.rpc("admin_set_platform_identity", {
    p_site_name: parsed.data.siteName,
    p_tagline: parsed.data.tagline,
    p_support_email: parsed.data.supportEmail ?? "",
    p_client_request_id: parsed.data.clientRequestId,
  });
  if (error?.code === "42501") redirect("/admin/configuracion/general?settings=forbidden");
  if (error?.code === "22023") redirect("/admin/configuracion/general?settings=invalid");

  const result = adminPlatformIdentityMutationResultSchema.safeParse(data);
  if (error || !result.success) redirect("/admin/configuracion/general?settings=error");

  updateTag("public-platform-identity");
  revalidatePath("/");
  revalidatePath("/admin/configuracion/general");
  revalidatePath("/admin/configuracion");
  redirect(`/admin/configuracion/general?settings=${result.data.changed ? "saved" : "unchanged"}`);
}
