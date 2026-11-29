"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { favoriteFeedbackPath, parseFavoriteFormData } from "@/features/favorites/schemas";
import { createSupabaseServerClient } from "@/lib/supabase/server";

async function getActionContext(formData: FormData) {
  const parsed = parseFavoriteFormData(formData);
  if (!parsed) redirect("/publicaciones");

  const supabase = await createSupabaseServerClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) redirect(`/iniciar-sesion?next=${encodeURIComponent(parsed.returnTo)}`);
  return { parsed, supabase };
}

function refreshFavoritePaths(listingId: string, returnTo: string) {
  const pathname = returnTo.split("?", 1)[0] || "/publicaciones";
  revalidatePath("/publicaciones");
  revalidatePath(`/publicaciones/${listingId}`);
  revalidatePath("/cuenta/favoritos");
  revalidatePath(pathname);
}

export async function addFavoriteAction(formData: FormData): Promise<never> {
  const { parsed, supabase } = await getActionContext(formData);
  const { error } = await supabase.from("favorites").insert({ listing_id: parsed.listingId });

  const feedback = !error || error.code === "23505"
    ? "added"
    : error.code === "42501" ? "unavailable" : "error";
  refreshFavoritePaths(parsed.listingId, parsed.returnTo);
  redirect(favoriteFeedbackPath(parsed.returnTo, parsed.listingId, feedback));
}

export async function removeFavoriteAction(formData: FormData): Promise<never> {
  const { parsed, supabase } = await getActionContext(formData);
  const { error } = await supabase.from("favorites").delete().eq("listing_id", parsed.listingId);
  refreshFavoritePaths(parsed.listingId, parsed.returnTo);
  redirect(favoriteFeedbackPath(parsed.returnTo, parsed.listingId, error ? "error" : "removed"));
}
