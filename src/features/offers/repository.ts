import "server-only";

import type { Database } from "@/types/database.types";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type OfferRow = Database["public"]["Tables"]["offers"]["Row"];
type TransactionRow = Database["public"]["Tables"]["transactions"]["Row"];

export type OfferSummary = Pick<OfferRow,
  | "id"
  | "from_user_id"
  | "to_user_id"
  | "parent_offer_id"
  | "amount_mxn_minor"
  | "status"
  | "created_at"
  | "expires_at"
  | "responded_at"
>;

export type TransactionSummary = Pick<TransactionRow,
  | "id"
  | "channel"
  | "price_mxn_minor"
  | "status"
  | "created_at"
>;

export type ConversationCommerce = {
  offers: OfferSummary[];
  transactions: TransactionSummary[];
  canOffer: boolean;
  listingIsActive: boolean;
};

export async function getConversationCommerce(
  conversationId: string,
  currentUserId: string,
): Promise<ConversationCommerce | null> {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user || user.id !== currentUserId) return null;

  const { data: conversation, error: conversationError } = await supabase
    .from("conversations")
    .select("listing_id")
    .eq("id", conversationId)
    .maybeSingle();
  if (conversationError) throw new Error("No fue posible cargar las ofertas de esta conversación.");
  if (!conversation) return null;

  const [offersResult, transactionsResult, activeListingResult, eligibilityResult] = await Promise.all([
    supabase.from("offers")
      .select("id, from_user_id, to_user_id, parent_offer_id, amount_mxn_minor, status, created_at, expires_at, responded_at")
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(50),
    supabase.from("transactions")
      .select("id, channel, price_mxn_minor, status, created_at")
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(20),
    supabase.from("marketplace_listings")
      .select("id")
      .eq("id", conversation.listing_id)
      .maybeSingle(),
    supabase.rpc("can_current_user_publish_listings"),
  ]);

  if (offersResult.error || transactionsResult.error || activeListingResult.error || eligibilityResult.error) {
    throw new Error("No fue posible cargar la actividad comercial de esta conversación.");
  }

  return {
    offers: offersResult.data,
    transactions: transactionsResult.data,
    canOffer: eligibilityResult.data === true,
    listingIsActive: Boolean(activeListingResult.data),
  };
}
