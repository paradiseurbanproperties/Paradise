import "server-only";

import { unstable_cache } from "next/cache";
import { cache } from "react";
import { getSupabasePublicConfig, type SupabasePublicConfig } from "@/lib/supabase/config";
import { createSupabasePublicClient } from "@/lib/supabase/public";
import { getAdminAal2Context } from "@/features/admin/authorization";
import { adminPlatformIdentitySchema, publicPlatformIdentitySchema } from "@/features/admin/platform-identity-schema";

export const defaultPublicPlatformIdentity = {
  siteName: "Paradise",
  tagline: "Dale una segunda vida. Construye un mejor planeta.",
  supportEmail: null,
} as const;

const getCachedPublicPlatformIdentity = unstable_cache(async (config: SupabasePublicConfig) => {
  const supabase = createSupabasePublicClient(config);
  const { data, error } = await supabase.rpc("get_public_platform_identity");
  if (error) throw error;
  const parsed = publicPlatformIdentitySchema.safeParse(data);
  if (!parsed.success) throw new Error("La identidad pública no tiene el formato esperado.");
  return parsed.data;
}, ["public-platform-identity"], { revalidate: 60, tags: ["public-platform-identity"] });

export const getPublicPlatformIdentity = cache(async function getPublicPlatformIdentity() {
  try {
    const config = getSupabasePublicConfig();
    return config ? await getCachedPublicPlatformIdentity(config) : defaultPublicPlatformIdentity;
  } catch {
    return defaultPublicPlatformIdentity;
  }
});

export async function getAdminPlatformIdentity() {
  const context = await getAdminAal2Context();
  if (!context.user || !context.isAdmin || !context.isAal2) {
    return { authorized: false as const, error: false as const, configuration: null };
  }

  const { data, error } = await context.supabase.rpc("admin_get_platform_identity");
  if (error) return { authorized: true as const, error: true as const, configuration: null };

  const parsed = adminPlatformIdentitySchema.safeParse(data);
  if (!parsed.success) return { authorized: true as const, error: true as const, configuration: null };
  return { authorized: true as const, error: false as const, configuration: parsed.data };
}
