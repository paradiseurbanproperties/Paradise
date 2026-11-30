import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { personalImpactSchema, publicImpactSchema } from "./impact-schema";

export async function getPublicImpactSummary() {
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("get_circular_impact_summary");
    if (error) return null;
    const parsed = publicImpactSchema.safeParse(data);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export async function getMyImpactSummary() {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { authenticated: false as const, summary: null };

  const { data, error } = await supabase.rpc("get_my_circular_impact_summary");
  const parsed = error ? null : personalImpactSchema.safeParse(data);
  return { authenticated: true as const, summary: parsed?.success ? parsed.data : null };
}
