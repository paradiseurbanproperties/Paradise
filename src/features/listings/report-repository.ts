import "server-only";

import { getAdminAal2Context, hasAdminPermission } from "@/features/admin/authorization";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function getListingForReport(listingId: string) {
  const supabase = await createSupabaseServerClient();
  const [{ data: { user }, error: authError }, { data: listing, error: listingError }] = await Promise.all([
    supabase.auth.getUser(),
    supabase
      .from("listings")
      .select("id, seller_id, title, municipality, state")
      .eq("id", listingId)
      .eq("status", "active")
      .maybeSingle(),
  ]);

  if (authError || listingError) return { authorized: Boolean(user), error: true, listing: null, userId: user?.id ?? null };
  return { authorized: Boolean(user), error: false, listing, userId: user?.id ?? null };
}

export async function getMyListingReports() {
  const supabase = await createSupabaseServerClient();
  const [{ data: { user }, error: authError }, reportsResult] = await Promise.all([
    supabase.auth.getUser(),
    supabase
      .from("listing_reports")
      .select("id, listing_title_snapshot, reason_code, details, status, resolution_code, created_at, reviewed_at")
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  if (authError || !user) return { authorized: false, error: false, reports: [] };
  if (reportsResult.error || !reportsResult.data) return { authorized: true, error: true, reports: [] };
  return { authorized: true, error: false, reports: reportsResult.data };
}

export type ListingReportReviewCard = {
  id: string;
  listingId: string | null;
  listingTitle: string;
  listingStatus: string | null;
  listingDescription: string | null;
  listingPriceMinor: number | null;
  listingLocation: string | null;
  categoryName: string | null;
  reasonCode: string;
  details: string;
  reporterName: string;
  reporterUsername: string | null;
  createdAt: string;
  images: Array<{ id: string; altText: string; width: number; height: number; signedUrl: string | null }>;
};

export async function getOpenListingReportsForModeration() {
  const context = await getAdminAal2Context();
  if (!context.user || !hasAdminPermission(context, "moderation") || !context.isAal2) {
    return { authorized: false, error: false, imagesError: false, reports: [] as ListingReportReviewCard[] };
  }

  const { supabase, user } = context;
  const { data: reportRows, error } = await supabase
    .from("listing_reports")
    .select("id, listing_id, listing_seller_id, listing_title_snapshot, reporter_id, reason_code, details, created_at")
    .eq("status", "open")
    .order("created_at", { ascending: true })
    .limit(25);

  if (error || !reportRows) {
    return { authorized: true, error: true, imagesError: false, reports: [] as ListingReportReviewCard[] };
  }

  const reports = reportRows.filter((report) => report.reporter_id !== user.id);
  const listingIds = [...new Set(reports.flatMap((report) => report.listing_id ? [report.listing_id] : []))];
  const profileIds = [...new Set(reports.flatMap((report) => [report.reporter_id, report.listing_seller_id].filter((id): id is string => Boolean(id))))];
  const [listingsResult, profilesResult, imagesResult] = await Promise.all([
    listingIds.length
      ? supabase.from("listings").select("id, seller_id, description, price_mxn_minor, municipality, state, category_id, status").in("id", listingIds)
      : Promise.resolve({ data: [], error: null }),
    profileIds.length
      ? supabase.from("profiles").select("id, username, display_name").in("id", profileIds)
      : Promise.resolve({ data: [], error: null }),
    listingIds.length
      ? supabase.from("listing_images").select("id, listing_id, storage_path, alt_text, width, height, position").in("listing_id", listingIds).order("position", { ascending: true })
      : Promise.resolve({ data: [], error: null }),
  ]);

  const listingById = new Map((listingsResult.data ?? []).map((listing) => [listing.id, listing]));
  const profileById = new Map((profilesResult.data ?? []).map((profile) => [profile.id, profile]));
  const categoryIds = [...new Set((listingsResult.data ?? []).map((listing) => listing.category_id))];
  const { data: categories } = categoryIds.length
    ? await supabase.from("categories").select("id, name").in("id", categoryIds)
    : { data: [] };
  const categoryById = new Map((categories ?? []).map((category) => [category.id, category.name]));

  const imageCounts = new Map<string, number>();
  const imageRows = (imagesResult.data ?? []).filter((image) => {
    const count = imageCounts.get(image.listing_id) ?? 0;
    if (count >= 3) return false;
    imageCounts.set(image.listing_id, count + 1);
    return true;
  });
  const signedResult = imageRows.length
    ? await supabase.storage.from("listing-images").createSignedUrls(imageRows.map((image) => image.storage_path), 300)
    : { data: [], error: null };
  const signedUrlByPath = new Map((signedResult.data ?? []).map((image) => [image.path, image.signedUrl]));
  const imagesByListing = new Map<string, typeof imageRows>();
  for (const image of imageRows) {
    imagesByListing.set(image.listing_id, [...(imagesByListing.get(image.listing_id) ?? []), image]);
  }

  return {
    authorized: true,
    error: false,
    imagesError: Boolean(imagesResult.error || signedResult.error),
    reports: reports.map((report) => {
      const listing = report.listing_id ? listingById.get(report.listing_id) : null;
      const reporter = report.reporter_id ? profileById.get(report.reporter_id) : null;
      const location = listing ? [listing.municipality, listing.state].filter(Boolean).join(", ") : null;
      return {
        id: report.id,
        listingId: report.listing_id,
        listingTitle: report.listing_title_snapshot,
        listingStatus: listing?.status ?? null,
        listingDescription: listing?.description ?? null,
        listingPriceMinor: listing?.price_mxn_minor ?? null,
        listingLocation: location,
        categoryName: listing ? categoryById.get(listing.category_id) ?? null : null,
        reasonCode: report.reason_code,
        details: report.details,
        reporterName: reporter?.display_name ?? "Cuenta ya no disponible",
        reporterUsername: reporter?.username ?? null,
        createdAt: report.created_at,
        images: (imagesByListing.get(report.listing_id ?? "") ?? []).map((image) => ({
          id: image.id,
          altText: image.alt_text,
          width: image.width,
          height: image.height,
          signedUrl: signedUrlByPath.get(image.storage_path) ?? null,
        })),
      };
    }),
  };
}
