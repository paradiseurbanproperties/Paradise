"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getAdminAal2Context } from "@/features/admin/authorization";
import {
  adminListingImageLimitFormSchema,
  adminListingImageLimitMutationResultSchema,
} from "@/features/admin/admin-listing-image-settings-schema";

export async function saveAdminListingImageLimitAction(formData: FormData): Promise<never> {
  const parsed = adminListingImageLimitFormSchema.safeParse({
    maxListingImages: formData.get("maxListingImages"),
    clientRequestId: formData.get("clientRequestId"),
  });
  if (!parsed.success) redirect("/admin/configuracion/publicaciones?settings=invalid");

  const context = await getAdminAal2Context();
  if (!context.user || !context.isAdmin) redirect("/iniciar-sesion?next=/admin/configuracion/publicaciones");
  if (!context.isAal2) redirect("/cuenta/seguridad?mfa=required");

  const { data, error } = await context.supabase.rpc("admin_set_listing_image_limit", {
    p_max_listing_images: parsed.data.maxListingImages,
    p_client_request_id: parsed.data.clientRequestId,
  });
  if (error?.code === "42501") redirect("/admin/configuracion/publicaciones?settings=forbidden");
  if (error?.code === "22023") redirect("/admin/configuracion/publicaciones?settings=invalid");

  const result = adminListingImageLimitMutationResultSchema.safeParse(data);
  if (error || !result.success) redirect("/admin/configuracion/publicaciones?settings=error");

  revalidatePath("/admin/configuracion/publicaciones");
  redirect(`/admin/configuracion/publicaciones?settings=${result.data.changed ? "saved" : "unchanged"}`);
}
