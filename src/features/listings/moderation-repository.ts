import "server-only";

import { getAdminAal2Context, hasAdminPermission } from "@/features/admin/authorization";

export type ListingModerationCard = {
  id: string;
  title: string;
  description: string;
  physicalCondition: string;
  circularityType: string;
  priceMxnMinor: number;
  municipality: string | null;
  state: string | null;
  createdAt: string;
  sellerName: string;
  sellerUsername: string | null;
  categoryName: string;
  images: Array<{
    id: string;
    altText: string;
    width: number;
    height: number;
    signedUrl: string | null;
  }>;
};

export async function getPendingListingsForModeration() {
  const context = await getAdminAal2Context();
  if (!context.user || !hasAdminPermission(context, "moderation") || !context.isAal2) {
    return { authorized: false, error: false, imagesError: false, listings: [] as ListingModerationCard[] };
  }

  const { supabase, user } = context;
  const { data: listings, error } = await supabase
    .from("listings")
    .select("id, seller_id, category_id, title, description, physical_condition, circularity_type, price_mxn_minor, municipality, state, created_at")
    .eq("status", "pending_review")
    .neq("seller_id", user.id)
    .order("created_at", { ascending: true })
    .limit(50);

  if (error || !listings) {
    return { authorized: true, error: true, imagesError: false, listings: [] as ListingModerationCard[] };
  }

  const sellerIds = [...new Set(listings.map((listing) => listing.seller_id))];
  const categoryIds = [...new Set(listings.map((listing) => listing.category_id))];
  const listingIds = listings.map((listing) => listing.id);
  const [{ data: profiles }, { data: categories }, imageResult] = await Promise.all([
    sellerIds.length
      ? supabase.from("profiles").select("id, username, display_name").in("id", sellerIds)
      : Promise.resolve({ data: [] }),
    categoryIds.length
      ? supabase.from("categories").select("id, name").in("id", categoryIds)
      : Promise.resolve({ data: [] }),
    listingIds.length
      ? supabase.from("listing_images").select("id, listing_id, storage_path, alt_text, position, width, height").in("listing_id", listingIds).order("position", { ascending: true })
      : Promise.resolve({ data: [], error: null }),
  ]);

  const imageRows = imageResult.data ?? [];
  const signedResult = imageRows.length
    ? await supabase.storage.from("listing-images").createSignedUrls(imageRows.map((image) => image.storage_path), 300)
    : { data: [], error: null };
  const signedUrlByPath = new Map((signedResult.data ?? []).map((image) => [image.path, image.signedUrl]));
  const profileById = new Map((profiles ?? []).map((profile) => [profile.id, profile]));
  const categoryById = new Map((categories ?? []).map((category) => [category.id, category.name]));
  const imagesByListing = new Map<string, typeof imageRows>();
  for (const image of imageRows) {
    imagesByListing.set(image.listing_id, [...(imagesByListing.get(image.listing_id) ?? []), image]);
  }

  return {
    authorized: true,
    error: false,
    imagesError: Boolean(imageResult.error || signedResult.error),
    listings: listings.map((listing) => ({
      id: listing.id,
      title: listing.title,
      description: listing.description,
      physicalCondition: listing.physical_condition,
      circularityType: listing.circularity_type,
      priceMxnMinor: listing.price_mxn_minor,
      municipality: listing.municipality,
      state: listing.state,
      createdAt: listing.created_at,
      sellerName: profileById.get(listing.seller_id)?.display_name ?? "Perfil disponible",
      sellerUsername: profileById.get(listing.seller_id)?.username ?? null,
      categoryName: categoryById.get(listing.category_id) ?? "Categoría",
      images: (imagesByListing.get(listing.id) ?? []).map((image) => ({
        id: image.id,
        altText: image.alt_text,
        width: image.width,
        height: image.height,
        signedUrl: signedUrlByPath.get(image.storage_path) ?? null,
      })),
    })),
  };
}
