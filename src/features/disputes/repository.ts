import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { disputeListSchema } from "./schema";

export async function getMyDisputes() {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { authenticated: false as const, disputes: [], error: false };
  const { data, error } = await supabase.rpc("get_my_transaction_disputes");
  const parsed = error ? null : disputeListSchema.safeParse(data);
  return { authenticated: true as const, disputes: parsed?.success ? parsed.data : [], error: !parsed?.success };
}
