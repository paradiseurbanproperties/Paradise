import "server-only";

import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const adminPermissionSchema = z.enum(["accounts", "verification", "moderation"]);
export type AdminPermission = z.infer<typeof adminPermissionSchema>;

const adminAccessSchema = z.object({
  isFullAdmin: z.boolean(),
  permissions: z.array(adminPermissionSchema),
});

export async function getAdminAal2Context() {
  const supabase = await createSupabaseServerClient();
  const [{ data: userData, error: userError }, { data: aalData, error: aalError }] = await Promise.all([
    supabase.auth.getUser(),
    supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
  ]);
  const user = userData.user;
  if (userError || !user || aalError) {
    return { supabase, user: null, isAdmin: false, permissions: [] as AdminPermission[], isAal2: false };
  }

  const { data: accessData, error: accessError } = await supabase.rpc("get_my_admin_access");
  const parsedAccess = accessError ? null : adminAccessSchema.safeParse(accessData);

  return {
    supabase,
    user,
    isAdmin: parsedAccess?.success === true && parsedAccess.data.isFullAdmin,
    permissions: parsedAccess?.success === true ? parsedAccess.data.permissions : [],
    isAal2: aalData.currentLevel === "aal2",
  };
}

export function hasAdminPermission(
  context: { isAdmin: boolean; permissions: readonly AdminPermission[] },
  permission: AdminPermission,
) {
  return context.isAdmin || context.permissions.includes(permission);
}
