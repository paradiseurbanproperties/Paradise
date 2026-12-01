import "server-only";

import type { MarketplaceListingWithAssets } from "@/features/search/repository";
import { marketplaceListingSelect, signListingImages } from "@/features/search/repository";
import { getPublicAvatarUrls } from "@/features/auth/avatar";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const favoritePageSize = 24;

export async function getFavoriteListingIds(userId: string, listingIds: string[]) {
  if (!listingIds.length) return new Set<string>();

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("favorites")
    .select("listing_id")
    .eq("user_id", userId)
    .in("listing_id", listingIds);

  if (error || !data) throw new Error("No fue posible cargar tus favoritos.");
  return new Set(data.map(({ listing_id }) => listing_id));
}

export type FavoriteListingEntry = {
  listingId: string;
  createdAt: string;
  listing: MarketplaceListingWithAssets | null;
};

export async function getMyFavorites(userId: string, page: number): Promise<{
  entries: FavoriteListingEntry[];
  totalCount: number;
}> {
  const safePage = Number.isInteger(page) && page > 0 ? page : 1;
  const start = (safePage - 1) * favoritePageSize;
  const supabase = await createSupabaseServerClient();
  const { data: favorites, count, error: favoriteError } = await supabase
    .from("favorites")
    .select("listing_id, created_at", { count: "exact" })
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .order("listing_id", { ascending: true })
    .range(start, start + favoritePageSize - 1);

  if (favoriteError || !favorites) throw new Error("No fue posible cargar tus favoritos.");
  if (!favorites.length) return { entries: [], totalCount: count ?? 0 };

  const { data: activeListings, error: listingError } = await supabase
    .from("marketplace_listings")
    .select(marketplaceListingSelect)
    .in("id", favorites.map(({ listing_id }) => listing_id));

  if (listingError || !activeListings) throw new Error("No fue posible cargar los artículos guardados.");

  const [imageUrls, avatarUrls] = await Promise.all([
    signListingImages(activeListings),
    getPublicAvatarUrls(activeListings.map((listing) => listing.seller_avatar_path)),
  ]);
  const listingById = new Map(activeListings.map((listing) => [listing.id, {
    ...listing,
    imageUrl: listing.primary_image_path ? imageUrls.get(listing.primary_image_path) ?? null : null,
    sellerAvatarUrl: listing.seller_avatar_path ? avatarUrls.get(listing.seller_avatar_path) ?? null : null,
  }]));

  return {
    entries: favorites.map(({ listing_id, created_at }) => ({
      listingId: listing_id,
      createdAt: created_at,
      listing: listingById.get(listing_id) ?? null,
    })),
    totalCount: count ?? 0,
  };
}
