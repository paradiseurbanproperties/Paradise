import "server-only";

import type { Database } from "@/types/database.types";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type ConversationSummary = Database["public"]["Functions"]["list_my_conversations"]["Returns"][number];

export type ConversationMessage = {
  id: string;
  senderId: string;
  body: string;
  createdAt: string;
};

export type ConversationDetail = {
  id: string;
  listingId: string;
  listingTitle: string;
  createdAt: string;
  lastMessageAt: string | null;
  currentUserId: string;
  currentRole: "buyer" | "seller";
  isArchived: boolean;
  isBlockedByCurrentUser: boolean;
  otherParticipant: { displayName: string; username: string };
  messages: ConversationMessage[];
};

export async function getMyConversationSummaries(): Promise<ConversationSummary[]> {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return [];

  const { data, error } = await supabase.rpc("list_my_conversations", { p_limit: 100 });
  if (error || !data) throw new Error("No fue posible cargar tus conversaciones.");
  return data;
}

export async function getListingConversationContactState(listingId: string, userId: string) {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user || user.id !== userId) {
    return { canMessage: false, conversationId: null };
  }

  const [eligibilityResult, existingResult] = await Promise.all([
    supabase.rpc("can_current_user_publish_listings"),
    supabase.from("conversations")
      .select("id")
      .eq("listing_id", listingId)
      .eq("buyer_id", user.id)
      .maybeSingle(),
  ]);

  return {
    canMessage: !eligibilityResult.error && eligibilityResult.data === true,
    conversationId: existingResult.error ? null : existingResult.data?.id ?? null,
  };
}

export async function canCurrentUserSendMessages(userId: string) {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user || user.id !== userId) return false;
  const { data, error } = await supabase.rpc("can_current_user_publish_listings");
  return !error && data === true;
}

export async function getConversationDetail(conversationId: string): Promise<ConversationDetail | null> {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return null;

  const { data: conversation, error: conversationError } = await supabase
    .from("conversations")
    .select("id, listing_id, listing_title_snapshot, buyer_id, seller_id, created_at, last_message_at")
    .eq("id", conversationId)
    .maybeSingle();
  if (conversationError) throw new Error("No fue posible cargar esta conversación.");
  if (!conversation) return null;

  const otherUserId = conversation.buyer_id === user.id ? conversation.seller_id : conversation.buyer_id;
  const [participantResult, profileResult, messagesResult, blockResult] = await Promise.all([
    supabase.from("conversation_participants")
      .select("participant_role, archived_at")
      .eq("conversation_id", conversation.id)
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase.from("profiles")
      .select("display_name, username")
      .eq("id", otherUserId)
      .maybeSingle(),
    supabase.from("messages")
      .select("id, sender_id, body, created_at")
      .eq("conversation_id", conversation.id)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(100),
    supabase.from("user_blocks")
      .select("blocker_id")
      .eq("blocker_id", user.id)
      .eq("blocked_id", otherUserId)
      .maybeSingle(),
  ]);

  if (participantResult.error || profileResult.error || messagesResult.error || blockResult.error) {
    throw new Error("No fue posible cargar esta conversación.");
  }
  if (!participantResult.data || !profileResult.data || !messagesResult.data) return null;

  return {
    id: conversation.id,
    listingId: conversation.listing_id,
    listingTitle: conversation.listing_title_snapshot,
    createdAt: conversation.created_at,
    lastMessageAt: conversation.last_message_at,
    currentUserId: user.id,
    currentRole: participantResult.data.participant_role as "buyer" | "seller",
    isArchived: participantResult.data.archived_at !== null,
    isBlockedByCurrentUser: Boolean(blockResult.data),
    otherParticipant: {
      displayName: profileResult.data.display_name,
      username: profileResult.data.username,
    },
    messages: [...messagesResult.data].reverse().map((message) => ({
      id: message.id,
      senderId: message.sender_id,
      body: message.body,
      createdAt: message.created_at,
    })),
  };
}
