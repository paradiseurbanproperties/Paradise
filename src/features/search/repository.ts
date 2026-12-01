import "server-only";

import { unstable_cache } from "next/cache";
import { cache } from "react";
import type { Database } from "@/types/database.types";
import type { MarketplaceFilters } from "@/features/search/schemas";
import type { ApproximateCoordinates } from "@/features/search/geolocation";
import { roundCoordinatesForSharing } from "@/features/search/geolocation";
import { mexicoCityDateStartUtc, mexicoCityDayAfterStartUtc } from "@/features/search/dates";
import { getSupabasePublicConfig, type SupabasePublicConfig } from "@/lib/supabase/config";
import { createSupabasePublicClient } from "@/lib/supabase/public";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getPublicAvatarUrls } from "@/features/auth/avatar";

export type MarketplaceListing = Omit<Database["public"]["Views"]["marketplace_listings"]["Row"], "search_document">;
export type MarketplaceListingWithAssets = MarketplaceListing & { imageUrl: string | null; sellerAvatarUrl: string | null };
export type NearbyMarketplaceListing = MarketplaceListingWithAssets & { distanceKm: number };

export const marketplaceListingSelect = "id, category_id, category_name, category_slug, title, description, brand, physical_condition, circularity_type, price_mxn_minor, currency, weight_grams, municipality, state, delivery_options, is_price_negotiable, created_at, updated_at, seller_username, seller_display_name, seller_avatar_path, seller_verified, primary_image_path, primary_image_alt, primary_image_width, primary_image_height, wholesale_min_quantity, wholesale_price_mxn_minor" as const;

const pageSize = 24;

const getCachedSignedListingImageUrls = unstable_cache(async (config: SupabasePublicConfig, paths: string[]) => {
  const supabase = createSupabasePublicClient(config);
  const { data, error } = await supabase.storage.from("listing-images").createSignedUrls(paths, 300);
  if (error || !data) throw error ?? new Error("No fue posible firmar las fotografías públicas.");
  return data.flatMap((image) => image.signedUrl ? [[image.path, image.signedUrl] as const] : []);
}, ["public-listing-image-urls"], { revalidate: 60 });

async function getPublicSignedListingImageUrls(paths: string[]) {
  const uniquePaths = [...new Set(paths)].sort();
  if (!uniquePaths.length) return new Map<string, string>();
  const config = getSupabasePublicConfig();
  if (!config) return new Map<string, string>();
  try {
    return new Map(await getCachedSignedListingImageUrls(config, uniquePaths));
  } catch {
    return new Map<string, string>();
  }
}

export async function signListingImages(rows: MarketplaceListing[]) {
  const paths = rows.flatMap((row) => row.primary_image_path ? [row.primary_image_path] : []);
  return getPublicSignedListingImageUrls(paths);
}

export async function getLatestMarketplaceListings(limit = 10) {
  const safeLimit = Number.isFinite(limit) ? Math.min(Math.max(Math.trunc(limit), 1), 10) : 10;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("marketplace_listings")
    .select(marketplaceListingSelect)
    .order("created_at", { ascending: false })
    .order("id", { ascending: true })
    .limit(safeLimit);

  if (error || !data) throw new Error("No fue posible cargar los artículos recientes.");
  const [signedUrls, avatarUrls] = await Promise.all([
    signListingImages(data),
    getPublicAvatarUrls(data.map((listing) => listing.seller_avatar_path)),
  ]);
  return data.map((listing) => ({
    ...listing,
    imageUrl: listing.primary_image_path ? signedUrls.get(listing.primary_image_path) ?? null : null,
    sellerAvatarUrl: listing.seller_avatar_path ? avatarUrls.get(listing.seller_avatar_path) ?? null : null,
  }));
}

export async function getWholesaleMarketplaceListings(limit = 24) {
  const safeLimit = Number.isFinite(limit) ? Math.min(Math.max(Math.trunc(limit), 1), 48) : 24;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("marketplace_listings")
    .select(marketplaceListingSelect)
    .not("wholesale_min_quantity", "is", null)
    .order("created_at", { ascending: false })
    .limit(safeLimit);
  if (error || !data) throw new Error("No fue posible cargar las ofertas de mayoreo.");
  const [signedUrls, avatarUrls] = await Promise.all([
    signListingImages(data),
    getPublicAvatarUrls(data.map((listing) => listing.seller_avatar_path)),
  ]);
  return data.map((listing) => ({
    ...listing,
    imageUrl: listing.primary_image_path ? signedUrls.get(listing.primary_image_path) ?? null : null,
    sellerAvatarUrl: listing.seller_avatar_path ? avatarUrls.get(listing.seller_avatar_path) ?? null : null,
  }));
}

export async function searchMarketplaceListings(filters: MarketplaceFilters) {
  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("marketplace_listings")
    .select(marketplaceListingSelect, { count: "exact" });

  if (filters.query) {
    query = query.textSearch("search_document", filters.query, { config: "spanish", type: "websearch" });
  }
  if (filters.categoryId) query = query.eq("category_id", filters.categoryId);
  if (filters.minPriceMinor !== undefined) query = query.gte("price_mxn_minor", filters.minPriceMinor);
  if (filters.maxPriceMinor !== undefined) query = query.lte("price_mxn_minor", filters.maxPriceMinor);
  if (filters.condition) query = query.eq("physical_condition", filters.condition);
  if (filters.circularity) query = query.eq("circularity_type", filters.circularity);
  if (filters.verifiedOnly) query = query.eq("seller_verified", true);
  if (filters.municipality) query = query.eq("municipality", filters.municipality);
  if (filters.state) query = query.eq("state", filters.state);
  if (filters.publishedFrom) query = query.gte("created_at", mexicoCityDateStartUtc(filters.publishedFrom));
  if (filters.publishedTo) query = query.lt("created_at", mexicoCityDayAfterStartUtc(filters.publishedTo));

  if (filters.sort === "price_asc") query = query.order("price_mxn_minor", { ascending: true });
  else if (filters.sort === "price_desc") query = query.order("price_mxn_minor", { ascending: false });
  else query = query.order("created_at", { ascending: false });

  query = query.order("id", { ascending: true });

  const offset = (filters.page - 1) * pageSize;
  const { data, error, count } = await query.range(offset, offset + pageSize - 1);
  if (error || !data) throw new Error("No fue posible cargar el catálogo.");

  const [signedUrls, avatarUrls] = await Promise.all([
    signListingImages(data),
    getPublicAvatarUrls(data.map((listing) => listing.seller_avatar_path)),
  ]);
  return {
    listings: data.map((listing) => ({
      ...listing,
      imageUrl: listing.primary_image_path ? signedUrls.get(listing.primary_image_path) ?? null : null,
      sellerAvatarUrl: listing.seller_avatar_path ? avatarUrls.get(listing.seller_avatar_path) ?? null : null,
    })),
    totalCount: count ?? 0,
    pageSize,
  };
}

export async function searchMarketplaceListingsNearby(
  filters: MarketplaceFilters,
  coordinates: ApproximateCoordinates,
  radiusKm: 1 | 5 | 10 | 25 | 50,
) {
  const approximate = roundCoordinatesForSharing(coordinates.latitude, coordinates.longitude);
  const supabase = await createSupabaseServerClient();
  const { data: matches, error: searchError } = await supabase.rpc("search_marketplace_nearby", {
    p_latitude: approximate.latitude,
    p_longitude: approximate.longitude,
    p_radius_km: radiusKm,
    p_query: filters.query || undefined,
    p_category_id: filters.categoryId,
    p_min_price_mxn_minor: filters.minPriceMinor,
    p_max_price_mxn_minor: filters.maxPriceMinor,
    p_condition: filters.condition,
    p_circularity_type: filters.circularity,
    p_verified_only: filters.verifiedOnly,
    p_municipality: filters.municipality || undefined,
    p_state: filters.state || undefined,
    p_published_from: filters.publishedFrom ? mexicoCityDateStartUtc(filters.publishedFrom) : undefined,
    p_published_to: filters.publishedTo ? mexicoCityDayAfterStartUtc(filters.publishedTo) : undefined,
    p_sort: filters.sort,
    p_page: filters.page,
  });

  if (searchError || !matches) throw new Error("No fue posible buscar artículos cercanos.");
  const ids = matches.map(({ listing_id }) => listing_id);
  if (!ids.length) {
    return { listings: [], totalCount: 0, pageSize, page: filters.page };
  }

  const { data, error } = await supabase
    .from("marketplace_listings")
    .select(marketplaceListingSelect)
    .in("id", ids);
  if (error || !data) throw new Error("No fue posible cargar el catálogo cercano.");

  const distanceById = new Map(matches.map(({ listing_id, distance_km }) => [listing_id, distance_km]));
  const listingById = new Map(data.map((listing) => [listing.id, listing]));
  const ordered = ids.flatMap((id) => {
    const listing = listingById.get(id);
    const distanceKm = distanceById.get(id);
    return listing && distanceKm !== undefined ? [{ ...listing, distanceKm }] : [];
  });
  const signedUrls = await signListingImages(ordered);
  const avatarUrls = await getPublicAvatarUrls(ordered.map((listing) => listing.seller_avatar_path));
  return {
    listings: ordered.map((listing): NearbyMarketplaceListing => ({
      ...listing,
      imageUrl: listing.primary_image_path ? signedUrls.get(listing.primary_image_path) ?? null : null,
      sellerAvatarUrl: listing.seller_avatar_path ? avatarUrls.get(listing.seller_avatar_path) ?? null : null,
    })),
    totalCount: matches[0]?.total_count ?? 0,
    pageSize,
    page: filters.page,
  };
}

export const getPublicMarketplaceListing = cache(async function getPublicMarketplaceListing(listingId: string) {
  const supabase = await createSupabaseServerClient();
  const { data: listing, error: listingError } = await supabase
    .from("marketplace_listings")
    .select(marketplaceListingSelect)
    .eq("id", listingId)
    .maybeSingle();

  if (listingError) throw new Error("No fue posible cargar el artículo.");
  if (!listing) return null;

  const [imagesResult, locationResult] = await Promise.all([
    supabase
      .from("listing_images")
      .select("id, storage_path, alt_text, position, width, height")
      .eq("listing_id", listingId)
      .order("position", { ascending: true }),
    supabase.rpc("get_public_listing_approximate_location", { p_listing_id: listingId }),
  ]);
  const { data: images, error: imagesError } = imagesResult;
  if (imagesError || !images) throw new Error("No fue posible cargar las fotografías del artículo.");

  const urls = await getPublicSignedListingImageUrls(images.map((image) => image.storage_path));
  const avatarUrls = await getPublicAvatarUrls([listing.seller_avatar_path]);

  return {
    ...listing,
    approximateLocation: locationResult.error ? null : locationResult.data?.[0] ?? null,
    sellerAvatarUrl: listing.seller_avatar_path ? avatarUrls.get(listing.seller_avatar_path) ?? null : null,
    images: images.map((image) => ({ ...image, signedUrl: urls.get(image.storage_path) ?? null })),
  };
});
