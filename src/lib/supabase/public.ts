import "server-only";

import { createClient } from "@supabase/supabase-js";
import type { SupabasePublicConfig } from "@/lib/supabase/config";
import type { Database } from "@/types/database.types";

export function createSupabasePublicClient({ url, publishableKey }: SupabasePublicConfig) {
  return createClient<Database>(url, publishableKey, {
    auth: {
      autoRefreshToken: false,
      detectSessionInUrl: false,
      persistSession: false,
    },
  });
}
