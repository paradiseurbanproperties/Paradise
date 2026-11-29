import { NextResponse, type NextRequest } from "next/server";
import { getSafeInternalPath } from "@/lib/security/safe-internal-path";
import { getPublicSiteUrl } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const destination = getSafeInternalPath(request.nextUrl.searchParams.get("next"));
  const siteOrigin = getPublicSiteUrl();
  const fallback = new URL("/iniciar-sesion?auth=callback", siteOrigin);
  if (!code) return NextResponse.redirect(fallback);

  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) return NextResponse.redirect(fallback);
    return NextResponse.redirect(new URL(destination, siteOrigin));
  } catch {
    return NextResponse.redirect(fallback);
  }
}
