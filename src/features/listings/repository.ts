import type { Database } from "@/types/database.types";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type ListingRow = Database["public"]["Tables"]["listings"]["Row"];

export async function getActiveCategories() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("categories")
    .select("id, name, slug")
    .eq("is_active", true)
    .order("sort_order", { ascending: true });

  if (error) throw new Error("No fue posible cargar las categorías.");
  return data;
}

export async function getSellerListings(sellerId: string) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("listings")
    .select("id, category_id, title, price_mxn_minor, status, created_at, updated_at")
    .eq("seller_id", sellerId)
    .order("updated_at", { ascending: false })
    .limit(100);

  if (error) throw new Error("No fue posible cargar tus publicaciones.");
  return data;
}

export async function getSellerListing(listingId: string, sellerId: string): Promise<ListingRow | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("listings")
    .select("*")
    .eq("id", listingId)
    .eq("seller_id", sellerId)
    .maybeSingle();

  if (error) throw new Error("No fue posible cargar la publicación.");
  return data;
}

export async function canCurrentUserPublishListings() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("can_current_user_publish_listings");
  return !error && data === true;
}
