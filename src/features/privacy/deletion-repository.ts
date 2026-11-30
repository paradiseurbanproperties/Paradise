import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { deletionRequestSchema } from "./deletion-schema";

export async function getMyDeletionRequest() {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { authenticated: false as const, request: null, error: false };
  const { data, error } = await supabase.rpc("get_my_account_deletion_request");
  if (error) return { authenticated: true as const, request: null, error: true };
  if (data === null) return { authenticated: true as const, request: null, error: false };
  const parsed = deletionRequestSchema.safeParse(data);
  return { authenticated: true as const, request: parsed.success ? parsed.data : null, error: !parsed.success };
}
