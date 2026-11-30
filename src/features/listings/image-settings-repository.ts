import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { HARD_MAX_LISTING_IMAGES } from "@/features/listings/image-constants";

type ListingImageSettingsClient = Awaited<ReturnType<typeof createSupabaseServerClient>>;

export async function readListingImageLimit(supabase: ListingImageSettingsClient): Promise<number | null> {
  const { data, error } = await supabase.rpc("get_listing_image_limit");
  if (error || typeof data !== "number" || !Number.isInteger(data) || data < 1 || data > HARD_MAX_LISTING_IMAGES) {
    return null;
  }
  return data;
}

export async function getListingImageLimit(): Promise<number | null> {
  try {
    const supabase = await createSupabaseServerClient();
    return readListingImageLimit(supabase);
  } catch {
    return null;
  }
}
