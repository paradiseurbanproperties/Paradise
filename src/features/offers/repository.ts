import "server-only";

import type { Database } from "@/types/database.types";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type OfferRow = Database["public"]["Tables"]["offers"]["Row"];
type TransactionRow = Database["public"]["Tables"]["transactions"]["Row"];
type PaymentRow = Database["public"]["Tables"]["payments"]["Row"];
type CommissionRow = Database["public"]["Tables"]["commissions"]["Row"];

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

export type PaymentSummary = Pick<PaymentRow,
  | "id"
  | "status"
  | "amount_mxn_minor"
  | "currency"
  | "created_at"
  | "client_request_id"
>;

export type CommissionSummary = Pick<CommissionRow,
  | "rate_bps"
  | "base_amount_mxn_minor"
  | "commission_amount_mxn_minor"
  | "seller_net_mxn_minor"
  | "status"
>;

export type TransactionSummary = Pick<TransactionRow,
  | "id"
  | "channel"
  | "price_mxn_minor"
  | "status"
  | "created_at"
> & {
  isBuyer: boolean;
  isSeller: boolean;
  latestPayment: (Omit<PaymentSummary, "client_request_id"> & { clientRequestId: string | null }) | null;
  commission: CommissionSummary | null;
};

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
      .eq("source", "negotiated")
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(50),
    supabase.from("transactions")
      .select("id, channel, price_mxn_minor, status, created_at, buyer_id, seller_id")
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

  const transactionIds = transactionsResult.data.map((transaction) => transaction.id);
  const [paymentsResult, commissionsResult] = transactionIds.length
    ? await Promise.all([
      supabase.from("payments")
        .select("id, transaction_id, buyer_id, status, amount_mxn_minor, currency, created_at, client_request_id")
        .in("transaction_id", transactionIds)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(100),
      supabase.from("commissions")
        .select("transaction_id, rate_bps, base_amount_mxn_minor, commission_amount_mxn_minor, seller_net_mxn_minor, status")
        .in("transaction_id", transactionIds),
    ])
    : [{ data: [], error: null }, { data: [], error: null }];

  if (paymentsResult.error || commissionsResult.error) {
    throw new Error("No fue posible cargar el resumen financiero de esta conversación.");
  }

  const transactions = transactionsResult.data.map((transaction) => {
    const latestPayment = paymentsResult.data.find((payment) => payment.transaction_id === transaction.id);
    const commission = commissionsResult.data.find((row) => row.transaction_id === transaction.id);
    return {
      id: transaction.id,
      channel: transaction.channel,
      price_mxn_minor: transaction.price_mxn_minor,
      status: transaction.status,
      created_at: transaction.created_at,
      isBuyer: transaction.buyer_id === currentUserId,
      isSeller: transaction.seller_id === currentUserId,
      latestPayment: latestPayment ? {
        id: latestPayment.id,
        status: latestPayment.status,
        amount_mxn_minor: latestPayment.amount_mxn_minor,
        currency: latestPayment.currency,
        created_at: latestPayment.created_at,
        clientRequestId: latestPayment.buyer_id === currentUserId ? latestPayment.client_request_id : null,
      } : null,
      commission: commission ? {
        rate_bps: commission.rate_bps,
        base_amount_mxn_minor: commission.base_amount_mxn_minor,
        commission_amount_mxn_minor: commission.commission_amount_mxn_minor,
        seller_net_mxn_minor: commission.seller_net_mxn_minor,
        status: commission.status,
      } : null,
    };
  });

  return {
    offers: offersResult.data,
    transactions,
    canOffer: eligibilityResult.data === true,
    listingIsActive: Boolean(activeListingResult.data),
  };
}
