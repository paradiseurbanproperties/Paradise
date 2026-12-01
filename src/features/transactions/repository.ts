import "server-only";

import type { Database, Json } from "@/types/database.types";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type TransactionRow = Database["public"]["Tables"]["transactions"]["Row"];

export type PrivateTransactionSummary = Pick<TransactionRow,
  | "id"
  | "buyer_id"
  | "seller_id"
  | "channel"
  | "conversation_id"
  | "listing_snapshot"
  | "price_mxn_minor"
  | "currency"
  | "status"
  | "client_request_id"
  | "created_at"
> & { isPurchase: boolean; isSale: boolean; itemTitle: string };

function isJsonObject(value: Json): value is { [key: string]: Json | undefined } {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function snapshotTitle(snapshot: Json) {
  if (!isJsonObject(snapshot)) return "Artículo de Paradise";
  return typeof snapshot.title === "string" && snapshot.title.trim() ? snapshot.title : "Artículo de Paradise";
}

export async function getMyTransactionHistory(expectedUserId: string) {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user || user.id !== expectedUserId) return { transactions: [], error: false };

  const columns = "id, buyer_id, seller_id, channel, conversation_id, listing_snapshot, price_mxn_minor, currency, status, client_request_id, created_at";
  const [purchasesResult, salesResult] = await Promise.all([
    supabase.from("transactions").select(columns).eq("buyer_id", user.id).order("created_at", { ascending: false }).limit(50),
    supabase.from("transactions").select(columns).eq("seller_id", user.id).order("created_at", { ascending: false }).limit(50),
  ]);
  if (purchasesResult.error || salesResult.error) return { transactions: [], error: true };

  const rows = new Map<string, TransactionRow>();
  for (const row of [...(purchasesResult.data ?? []), ...(salesResult.data ?? [])]) rows.set(row.id, row as TransactionRow);
  const transactions = [...rows.values()]
    .sort((left, right) => right.created_at.localeCompare(left.created_at) || right.id.localeCompare(left.id))
    .slice(0, 100)
    .map((row): PrivateTransactionSummary => ({
      id: row.id,
      buyer_id: row.buyer_id,
      seller_id: row.seller_id,
      channel: row.channel,
      conversation_id: row.conversation_id,
      listing_snapshot: row.listing_snapshot,
      price_mxn_minor: row.price_mxn_minor,
      currency: row.currency,
      status: row.status,
      client_request_id: row.client_request_id,
      created_at: row.created_at,
      isPurchase: row.buyer_id === user.id,
      isSale: row.seller_id === user.id,
      itemTitle: snapshotTitle(row.listing_snapshot),
    }));

  return { transactions, error: false };
}
