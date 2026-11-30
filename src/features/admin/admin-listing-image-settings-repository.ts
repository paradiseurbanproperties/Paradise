import "server-only";

import { getAdminAal2Context } from "@/features/admin/authorization";
import { adminListingImageSettingsSchema } from "@/features/admin/admin-listing-image-settings-schema";

export async function getAdminListingImageSettings() {
  const context = await getAdminAal2Context();
  if (!context.user || !context.isAdmin || !context.isAal2) {
    return { authorized: false as const, error: false as const, configuration: null };
  }

  const { data, error } = await context.supabase.rpc("admin_get_listing_image_settings");
  if (error) return { authorized: true as const, error: true as const, configuration: null };

  const parsed = adminListingImageSettingsSchema.safeParse(data);
  if (!parsed.success) return { authorized: true as const, error: true as const, configuration: null };
  return { authorized: true as const, error: false as const, configuration: parsed.data };
}
