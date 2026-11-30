import "server-only";

import { getAdminAal2Context } from "@/features/admin/authorization";
import { adminCategoryConfigurationSchema } from "@/features/admin/admin-category-schema";

export async function getAdminCategoryConfiguration() {
  const context = await getAdminAal2Context();
  if (!context.user || !context.isAdmin || !context.isAal2) {
    return { authorized: false as const, error: false as const, configuration: null };
  }

  const { data, error } = await context.supabase.rpc("admin_list_category_configuration");
  if (error) return { authorized: true as const, error: true as const, configuration: null };

  const parsed = adminCategoryConfigurationSchema.safeParse(data);
  if (!parsed.success) return { authorized: true as const, error: true as const, configuration: null };
  return { authorized: true as const, error: false as const, configuration: parsed.data };
}
