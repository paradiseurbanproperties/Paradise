import { createSupabaseServerClient } from "@/lib/supabase/server";

const profileFields = "id, username, display_name, bio, avatar_path, municipality, created_at" as const;

export async function hasAuthenticatedSession() {
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.getClaims();
    return !error && typeof data?.claims.sub === "string";
  } catch {
    return false;
  }
}

export type PublicProfile = {
  id: string;
  username: string;
  display_name: string;
  bio: string;
  avatar_path: string | null;
  municipality: string | null;
  created_at: string;
};

export async function getCurrentIdentity() {
  const supabase = await createSupabaseServerClient();
  const { data, error: claimsError } = await supabase.auth.getClaims();
  const userId = typeof data?.claims.sub === "string" ? data.claims.sub : null;
  if (claimsError || !userId) return null;

  const [{ data: profile, error: profileError }, { data: role, error: roleError }] = await Promise.all([
    supabase.from("profiles").select(profileFields).eq("id", userId).maybeSingle(),
    supabase.from("user_roles").select("role").eq("user_id", userId).eq("role", "admin").maybeSingle(),
  ]);
  if (profileError || roleError || !profile) return null;
  return { userId, profile: profile as PublicProfile, role: role ? "admin" : "user" };
}

export async function getPublicProfileByUsername(username: string): Promise<PublicProfile | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("profiles")
    .select(profileFields)
    .eq("username", username)
    .maybeSingle();
  if (error || !data) return null;
  return data as PublicProfile;
}
