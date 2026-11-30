import { describe, expect, it } from "vitest";
import { parseReviewModeration, parseReviewReport, parseReviewResponse, parseReviewSubmission } from "@/features/reviews/schemas";

const conversationId = "5e7a5898-811c-4d55-89d8-f12f3b8417b7";
const transactionId = "0bb40168-7d16-4fce-b08b-b1cedbe32f55";
const reviewId = "05e7bd90-7a5a-402d-a5a8-f628f6a23b4f";

describe("review form validation", () => {
  it("accepts a valid transaction review and normalizes its comment", () => {
    const form = new FormData();
    form.set("conversationId", conversationId);
    form.set("transactionId", transactionId);
    form.set("rating", "5");
    form.set("comment", "  Intercambio claro y amable.  ");
    expect(parseReviewSubmission(form)).toMatchObject({ success: true, data: { rating: 5, comment: "Intercambio claro y amable." } });
  });

  it("rejects ratings outside the allowed scale and short comments", () => {
    const form = new FormData();
    form.set("conversationId", conversationId);
    form.set("transactionId", transactionId);
    form.set("rating", "6");
    form.set("comment", "bien");
    expect(parseReviewSubmission(form).success).toBe(false);
  });

  it("requires a specific description for an other report reason", () => {
    const form = new FormData();
    form.set("reviewId", reviewId);
    form.set("username", "paradise_user");
    form.set("reasonCode", "other");
    form.set("details", "Muy breve");
    expect(parseReviewReport(form).success).toBe(false);
  });

  it("validates response and moderation resolution identifiers", () => {
    const response = new FormData();
    response.set("reviewId", reviewId);
    response.set("username", "paradise_user");
    response.set("response", "Gracias por compartir tu experiencia.");
    expect(parseReviewResponse(response).success).toBe(true);

    const moderation = new FormData();
    moderation.set("reportId", reviewId);
    moderation.set("resolutionCode", "review_hidden");
    expect(parseReviewModeration(moderation).success).toBe(true);
    moderation.set("resolutionCode", "approve_everything");
    expect(parseReviewModeration(moderation).success).toBe(false);
  });
});
