import type { Database } from "@/types/database.types";
import { unstable_cache } from "next/cache";
import { getSupabasePublicConfig, type SupabasePublicConfig } from "@/lib/supabase/config";
import { createSupabasePublicClient } from "@/lib/supabase/public";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type ListingRow = Database["public"]["Tables"]["listings"]["Row"];

const getCachedActiveCategories = unstable_cache(async (config: SupabasePublicConfig) => {
  const supabase = createSupabasePublicClient(config);
  const { data, error } = await supabase
    .from("categories")
    .select("id, name, slug")
    .eq("is_active", true)
    .order("sort_order", { ascending: true });

  if (error) throw new Error("No fue posible cargar las categorías.");
  return data;
}, ["active-categories"], { revalidate: 60, tags: ["active-categories"] });

export async function getActiveCategories() {
  const config = getSupabasePublicConfig();
  if (!config) throw new Error("Supabase no está configurado. Revisa .env.local.");
  return getCachedActiveCategories(config);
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

export async function getSellerListingApproximateLocation(listingId: string, sellerId: string) {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user || user.id !== sellerId) return null;

  const { data, error } = await supabase.rpc("get_my_listing_approximate_location", {
    p_listing_id: listingId,
  });
  if (error) throw new Error("No fue posible cargar tu zona aproximada.");
  return data[0] ?? null;
}

export async function getSellerListingImages(listingId: string) {
  const supabase = await createSupabaseServerClient();
  const { data: images, error } = await supabase
    .from("listing_images")
    .select("id, storage_path, alt_text, position, width, height")
    .eq("listing_id", listingId)
    .order("position", { ascending: true });

  if (error) throw new Error("No fue posible cargar las fotos de la publicación.");
  if (!images.length) return [];

  const { data: signedUrls, error: signingError } = await supabase.storage
    .from("listing-images")
    .createSignedUrls(images.map(({ storage_path }) => storage_path), 300);
  if (signingError || !signedUrls) {
    return images.map((image) => ({
      id: image.id,
      altText: image.alt_text,
      position: image.position,
      width: image.width,
      height: image.height,
      signedUrl: null,
    }));
  }

  const signedUrlByPath = new Map(signedUrls.map(({ path, signedUrl }) => [path, signedUrl]));
  return images.map((image) => ({
    id: image.id,
    altText: image.alt_text,
    position: image.position,
    width: image.width,
    height: image.height,
    signedUrl: signedUrlByPath.get(image.storage_path) ?? null,
  }));
}

export async function getSellerListingPriceHistory(listingId: string) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("listing_price_history")
    .select("previous_price_mxn_minor, new_price_mxn_minor, changed_at")
    .eq("listing_id", listingId)
    .order("changed_at", { ascending: false })
    .order("id", { ascending: false });

  if (error) throw new Error("No fue posible cargar el historial de precios.");
  return data;
}

export async function canCurrentUserPublishListings() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("can_current_user_publish_listings");
  return !error && data === true;
}
