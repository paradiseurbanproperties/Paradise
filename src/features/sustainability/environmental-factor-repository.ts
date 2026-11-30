import "server-only";
import { getAdminAal2Context } from "@/features/admin/authorization";
import { environmentalFactorCatalogSchema } from "@/features/sustainability/environmental-factor-schema";

export async function getAdminEnvironmentalFactorCatalog() {
  const context = await getAdminAal2Context();
  if (!context.user || !context.isAdmin || !context.isAal2) {
    return { authorized: false as const, error: false as const, catalog: null };
  }

  const { data, error } = await context.supabase.rpc("admin_list_environmental_factor_catalog");
  if (error) return { authorized: true as const, error: true as const, catalog: null };

  const parsed = environmentalFactorCatalogSchema.safeParse(data);
  if (!parsed.success) return { authorized: true as const, error: true as const, catalog: null };
  return { authorized: true as const, error: false as const, catalog: parsed.data };
}
