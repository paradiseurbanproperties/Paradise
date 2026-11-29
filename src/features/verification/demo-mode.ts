import { getSupabasePublicConfig } from "@/lib/supabase/config";

export function isIdentityDemoEnabled() {
  if (
    process.env.PARADISE_IDENTITY_DEMO_ENABLED !== "true"
    || process.env.PARADISE_DEPLOYMENT_ENV === "production"
    || process.env.VERCEL === "1"
    || process.env.VERCEL_ENV === "production"
  ) return false;

  const config = getSupabasePublicConfig();
  if (!config) return false;
  const { hostname, protocol } = new URL(config.url);
  return protocol === "http:" && (hostname === "localhost" || hostname === "127.0.0.1");
}
