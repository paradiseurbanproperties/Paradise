import "server-only";

import { createSupabaseServiceClient } from "@/lib/supabase/service";

export async function recordPublicListingDetailView(listingId: string) {
  try {
    const service = createSupabaseServiceClient();
    await service.rpc("service_record_listing_detail_view", { p_listing_id: listingId });
  } catch {
    // Analytics must not prevent a public listing from rendering.
  }
}
