import { cache } from "react";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const profileFields = "id, username, display_name, bio, avatar_path, municipality, created_at" as const;

const getAuthenticatedUserId = cache(async () => {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getClaims();
  return !error && typeof data?.claims.sub === "string" ? data.claims.sub : null;
});

export async function hasAuthenticatedSession() {
  try {
    return Boolean(await getAuthenticatedUserId());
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

export const getCurrentPublicIdentity = cache(async function getCurrentPublicIdentity() {
  const userId = await getAuthenticatedUserId();
  if (!userId) return null;
  const supabase = await createSupabaseServerClient();
  const { data: profile, error } = await supabase.from("profiles").select(profileFields).eq("id", userId).maybeSingle();
  if (error || !profile) return null;
  return { userId, profile: profile as PublicProfile };
});

export const getCurrentIdentity = cache(async function getCurrentIdentity() {
  const userId = await getAuthenticatedUserId();
  if (!userId) return null;
  const supabase = await createSupabaseServerClient();

  const [{ data: profile, error: profileError }, { data: role, error: roleError }] = await Promise.all([
    supabase.from("profiles").select(profileFields).eq("id", userId).maybeSingle(),
    supabase.from("user_roles").select("role").eq("user_id", userId).eq("role", "admin").maybeSingle(),
  ]);
  if (profileError || roleError || !profile) return null;
  return { userId, profile: profile as PublicProfile, role: role ? "admin" : "user" };
});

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
