import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";

const pageSize = 500;
const maxRowsPerSection = 5000;

async function collectRows<T>(
  fetchPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
): Promise<T[]> {
  const rows: T[] = [];
  while (rows.length < maxRowsPerSection) {
    const { data, error } = await fetchPage(rows.length, rows.length + pageSize - 1);
    if (error || !data) throw new Error("No se pudieron consultar los datos de la cuenta.");
    rows.push(...data);
    if (data.length < pageSize) return rows;
  }
  const { data, error } = await fetchPage(maxRowsPerSection, maxRowsPerSection);
  if (error || !data || data.length) throw new Error("La exportación supera el límite por sección.");
  return rows;
}

export async function getMyDataExport() {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return null;
  const userId = user.id;

  const [profile, preferences, consents, listings, listingImages, favorites, messages,
    offers, transactions, payments, reviews, listingReports, conversationReports, notifications, verification] = await Promise.all([
    collectRows((from, to) => supabase.from("profiles").select("*").eq("id", userId).range(from, to)),
    collectRows((from, to) => supabase.from("user_preferences").select("*").eq("user_id", userId).range(from, to)),
    collectRows((from, to) => supabase.from("user_consents").select("*").eq("user_id", userId).order("document_type").order("document_version").range(from, to)),
    collectRows((from, to) => supabase.from("listings").select("*").eq("seller_id", userId).order("id").range(from, to)),
    collectRows((from, to) => supabase.from("listing_images").select("*, listings!inner(seller_id)").eq("listings.seller_id", userId).order("id").range(from, to)),
    collectRows((from, to) => supabase.from("favorites").select("*").eq("user_id", userId).order("listing_id").range(from, to)),
    collectRows((from, to) => supabase.from("messages").select("*").eq("sender_id", userId).order("id").range(from, to)),
    collectRows((from, to) => supabase.from("offers").select("*").eq("from_user_id", userId).order("id").range(from, to)),
    collectRows((from, to) => supabase.from("transactions").select("*").or(`buyer_id.eq.${userId},seller_id.eq.${userId}`).order("id").range(from, to)),
    collectRows((from, to) => supabase.from("payments").select("*").eq("buyer_id", userId).order("id").range(from, to)),
    collectRows((from, to) => supabase.rpc("get_my_reviews_for_export", { p_offset: from, p_limit: to - from + 1 })),
    collectRows((from, to) => supabase.from("listing_reports").select("*").eq("reporter_id", userId).order("id").range(from, to)),
    collectRows((from, to) => supabase.from("conversation_reports").select("*").eq("reporter_id", userId).order("id").range(from, to)),
    collectRows((from, to) => supabase.from("notifications").select("*").eq("user_id", userId).order("id").range(from, to)),
    collectRows((from, to) => supabase.rpc("get_my_verification_data").range(from, to)),
  ]);

  return {
    formatVersion: 1,
    generatedAt: new Date().toISOString(),
    account: { id: userId, email: user.email, createdAt: user.created_at, emailConfirmedAt: user.email_confirmed_at },
    data: { profile, preferences, consents, listings, listingImages, favorites, messages,
      offers, transactions, payments, reviews, listingReports, conversationReports, notifications, verification },
    note: "Las imágenes binarias y los documentos privados no se incluyen en este JSON. Los pagos son simulados.",
  };
}
