import "server-only";

import type { Database } from "@/types/database.types";
import { getAdminAal2Context, hasAdminPermission } from "@/features/admin/authorization";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type PublicProfileReview = Database["public"]["Views"]["public_profile_reviews"]["Row"];
export type PublicProfileReviewStats = Database["public"]["Views"]["public_profile_review_stats"]["Row"];
export type PublicProfileTransactionStats = Database["public"]["Views"]["public_profile_transaction_stats"]["Row"];
export type ConversationReviewState = Database["public"]["Functions"]["get_conversation_review_state"]["Returns"][number];

export async function getConversationReviewState(conversationId: string, expectedUserId: string) {
  const supabase = await createSupabaseServerClient();
  const [{ data: { user }, error: authError }, result] = await Promise.all([
    supabase.auth.getUser(),
    supabase.rpc("get_conversation_review_state", { p_conversation_id: conversationId }),
  ]);
  if (authError || !user || user.id !== expectedUserId || result.error) return null;
  return (result.data?.[0] ?? null) as ConversationReviewState | null;
}

export async function getPublicProfileReviews(username: string) {
  const supabase = await createSupabaseServerClient();
  const [reviewsResult, statsResult, transactionStatsResult, userResult, eligibilityResult] = await Promise.all([
    supabase.from("public_profile_reviews")
      .select("id, subject_username, reviewer_username, reviewer_display_name, reviewer_role, reviewed_as, rating, comment, created_at, response, response_at")
      .eq("subject_username", username)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(50),
    supabase.from("public_profile_review_stats")
      .select("profile_username, reviewed_as, review_count, average_rating, one_star_count, two_star_count, three_star_count, four_star_count, five_star_count")
      .eq("profile_username", username),
    supabase.from("public_profile_transaction_stats")
      .select("profile_username, transaction_role, completed_transaction_count")
      .eq("profile_username", username),
    supabase.auth.getUser(),
    supabase.rpc("can_current_user_publish_listings"),
  ]);

  return {
    reviews: reviewsResult.error ? [] : (reviewsResult.data ?? []) as PublicProfileReview[],
    stats: statsResult.error ? [] : (statsResult.data ?? []) as PublicProfileReviewStats[],
    transactionStats: transactionStatsResult.error ? [] : (transactionStatsResult.data ?? []) as PublicProfileTransactionStats[],
    canReport: Boolean(userResult.data.user && eligibilityResult.data === true && !eligibilityResult.error),
    error: Boolean(reviewsResult.error || statsResult.error || transactionStatsResult.error),
  };
}

export type ReviewReportCard = {
  id: string;
  reviewId: string;
  reasonCode: string;
  details: string;
  createdAt: string;
  review: PublicProfileReview | null;
};

export async function getOpenReviewReportsForModeration() {
  const context = await getAdminAal2Context();
  if (!context.user || !hasAdminPermission(context, "moderation") || !context.isAal2) {
    return { authorized: false, error: false, reports: [] as ReviewReportCard[] };
  }

  const { data: rows, error } = await context.supabase.from("review_reports")
    .select("id, review_id, reason_code, details, created_at")
    .eq("status", "open")
    .order("created_at", { ascending: true })
    .limit(50);
  if (error || !rows) return { authorized: true, error: true, reports: [] as ReviewReportCard[] };

  const ids = [...new Set(rows.map((row) => row.review_id))];
  const reviewResult = ids.length
    ? await context.supabase.from("public_profile_reviews")
      .select("id, subject_username, reviewer_username, reviewer_display_name, reviewer_role, reviewed_as, rating, comment, created_at, response, response_at")
      .in("id", ids)
    : { data: [], error: null };
  const reviewById = new Map((reviewResult.data ?? []).map((review) => [review.id, review as PublicProfileReview]));

  return {
    authorized: true,
    error: Boolean(reviewResult.error),
    reports: rows.map((row) => ({
      id: row.id,
      reviewId: row.review_id,
      reasonCode: row.reason_code,
      details: row.details,
      createdAt: row.created_at,
      review: reviewById.get(row.review_id) ?? null,
    })),
  };
}
