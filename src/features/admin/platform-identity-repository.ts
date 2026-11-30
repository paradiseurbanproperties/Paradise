import "server-only";

import { cache } from "react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getAdminAal2Context } from "@/features/admin/authorization";
import { adminPlatformIdentitySchema, publicPlatformIdentitySchema } from "@/features/admin/platform-identity-schema";

export const defaultPublicPlatformIdentity = {
  siteName: "Paradise",
  tagline: "Dale una segunda vida. Construye un mejor planeta.",
  supportEmail: null,
} as const;

export const getPublicPlatformIdentity = cache(async function getPublicPlatformIdentity() {
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("get_public_platform_identity");
    if (error) return defaultPublicPlatformIdentity;
    const parsed = publicPlatformIdentitySchema.safeParse(data);
    return parsed.success ? parsed.data : defaultPublicPlatformIdentity;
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
