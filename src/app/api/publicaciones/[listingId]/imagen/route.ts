import { NextResponse, type NextRequest } from "next/server";
import { getSupabasePublicConfig } from "@/lib/supabase/config";
import { createSupabasePublicClient } from "@/lib/supabase/public";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ listingId: string }> },
) {
  const { listingId } = await params;
  const path = request.nextUrl.searchParams.get("path");
  if (!/^[0-9a-f-]{36}$/i.test(listingId) || !path || path.length > 500) {
    return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  }

  const config = getSupabasePublicConfig();
  if (!config) return new Response(null, { status: 503, headers: { "Cache-Control": "no-store" } });

  const supabase = createSupabasePublicClient(config);
  const { data: image, error: lookupError } = await supabase
    .from("listing_images")
    .select("storage_path")
    .eq("listing_id", listingId)
    .eq("storage_path", path)
    .maybeSingle();
  if (lookupError || !image) return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });

  const { data, error } = await supabase.storage.from("listing-images").createSignedUrl(image.storage_path, 300);
  if (error || !data?.signedUrl) return new Response(null, { status: 502, headers: { "Cache-Control": "no-store" } });
  return NextResponse.redirect(data.signedUrl, { status: 307, headers: { "Cache-Control": "no-store" } });
}
