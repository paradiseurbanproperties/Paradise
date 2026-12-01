import "server-only";

import { z } from "zod";
import { getAdminAal2Context } from "@/features/admin/authorization";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const walletEntrySchema = z.object({
  id: z.string().uuid(),
  entryType: z.enum(["sale_release", "transfer_requested", "transfer_cancelled"]),
  direction: z.enum(["credit", "debit"]),
  amountMxnMinor: z.number().int().nonnegative(),
  createdAt: z.string(),
  itemTitle: z.string(),
});

const walletRequestSchema = z.object({
  id: z.string().uuid(),
  amountMxnMinor: z.number().int().positive(),
  status: z.enum(["requested", "cancelled", "rejected"]),
  createdAt: z.string(),
  resolvedAt: z.string().nullable(),
});

export const sellerWalletSchema = z.object({
  availableMxnMinor: z.string().regex(/^\d+$/),
  pendingTransferMxnMinor: z.string().regex(/^\d+$/),
  entries: z.array(walletEntrySchema),
  requests: z.array(walletRequestSchema),
});

export type SellerWallet = z.infer<typeof sellerWalletSchema>;

export async function getMySellerWallet(expectedUserId: string) {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user || user.id !== expectedUserId) {
    return { wallet: null, error: false };
  }

  const { data, error } = await supabase.rpc("get_my_seller_wallet");
  if (error) return { wallet: null, error: true };
  const parsed = sellerWalletSchema.safeParse(data);
  if (!parsed.success) return { wallet: null, error: true };
  return { wallet: parsed.data, error: false };
}

const adminTransferSchema = z.object({
  requestId: z.string().uuid(),
  sellerId: z.string().uuid(),
  sellerUsername: z.string(),
  sellerName: z.string(),
  amountMxnMinor: z.number().int().positive(),
  createdAt: z.string(),
});

export async function getAdminSellerWalletTransferRequests() {
  const context = await getAdminAal2Context();
  if (!context.user || !context.isAdmin || !context.isAal2) {
    return { authorized: false, requests: [], error: false };
  }

  const { data, error } = await context.supabase.rpc("admin_list_seller_wallet_transfer_requests");
  if (error) return { authorized: true, requests: [], error: true };
  const parsed = z.array(adminTransferSchema).safeParse(data);
  if (!parsed.success) return { authorized: true, requests: [], error: true };
  return { authorized: true, requests: parsed.data, error: false };
}
