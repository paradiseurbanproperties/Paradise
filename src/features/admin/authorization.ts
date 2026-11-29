import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function getAdminAal2Context() {
  const supabase = await createSupabaseServerClient();
  const [{ data: userData, error: userError }, { data: aalData, error: aalError }] = await Promise.all([
    supabase.auth.getUser(),
    supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
  ]);
  const user = userData.user;
  if (userError || !user || aalError) return { supabase, user: null, isAdmin: false, isAal2: false };

  const { data: role, error: roleError } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id)
    .eq("role", "admin")
    .maybeSingle();

  return {
    supabase,
    user,
    isAdmin: !roleError && role?.role === "admin",
    isAal2: aalData.currentLevel === "aal2",
  };
}
