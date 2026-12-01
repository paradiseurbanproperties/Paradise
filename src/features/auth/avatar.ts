import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function getPublicAvatarUrls(paths: Array<string | null | undefined>) {
  const uniquePaths = [...new Set(paths.filter((path): path is string => Boolean(path)))];
  if (!uniquePaths.length) return new Map<string, string>();

  const supabase = await createSupabaseServerClient();
  return new Map(uniquePaths.map((path) => [
    path,
    supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl,
  ]));
}

export async function getPublicAvatarUrl(path: string | null | undefined) {
  if (!path) return null;
  const urls = await getPublicAvatarUrls([path]);
  return urls.get(path) ?? null;
}
