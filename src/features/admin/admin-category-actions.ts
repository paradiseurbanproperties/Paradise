"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { getAdminAal2Context } from "@/features/admin/authorization";
import {
  adminCategoryFormSchema,
  adminCategoryMutationResultSchema,
} from "@/features/admin/admin-category-schema";

export async function saveAdminCategoryAction(formData: FormData): Promise<never> {
  const parsed = adminCategoryFormSchema.safeParse({
    categoryId: formData.get("categoryId"),
    name: formData.get("name"),
    slug: formData.get("slug"),
    description: formData.get("description"),
    sortOrder: formData.get("sortOrder"),
    isActive: formData.get("isActive"),
    clientRequestId: formData.get("clientRequestId"),
  });
  if (!parsed.success) redirect("/admin/configuracion?category=invalid");

  const context = await getAdminAal2Context();
  if (!context.user || !context.isAdmin) redirect("/iniciar-sesion?next=/admin/configuracion");
  if (!context.isAal2) redirect("/cuenta/seguridad?mfa=required");

  const commonArgs = {
    p_name: parsed.data.name,
    p_slug: parsed.data.slug,
    p_description: parsed.data.description,
    p_sort_order: parsed.data.sortOrder,
    p_is_active: parsed.data.isActive,
    p_client_request_id: parsed.data.clientRequestId,
  };
  const { data, error } = parsed.data.categoryId
    ? await context.supabase.rpc("admin_update_category", {
        p_category_id: parsed.data.categoryId,
        ...commonArgs,
      })
    : await context.supabase.rpc("admin_create_category", commonArgs);
  if (error?.code === "42501") redirect("/admin/configuracion?category=forbidden");
  if (error?.code === "22023") redirect("/admin/configuracion?category=invalid");
  if (error?.code === "23505") redirect("/admin/configuracion?category=duplicate");
  if (error?.code === "55000") redirect("/admin/configuracion?category=in_use");
  if (error?.code === "54000") redirect("/admin/configuracion?category=limit");
  if (error?.code === "P0002") redirect("/admin/configuracion?category=missing");

  const result = adminCategoryMutationResultSchema.safeParse(data);
  if (error || !result.success) redirect("/admin/configuracion?category=error");

  updateTag("active-categories");
  revalidatePath("/admin/configuracion");
  revalidatePath("/admin/finanzas");
  revalidatePath("/publicaciones");
  revalidatePath("/");
  redirect(`/admin/configuracion?category=${result.data.changed ? "saved" : "unchanged"}`);
}
