import type { NextRequest } from "next/server";
import { updateSupabaseSession } from "@/lib/supabase/update-session";

export async function proxy(request: NextRequest) {
  return updateSupabaseSession(request);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon\\.ico|icons/|fonts/|images/|demo/|manifest\\.webmanifest|robots\\.txt|sitemap\\.xml).*)"],
};
