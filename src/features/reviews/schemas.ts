import { z } from "zod";

export const reviewReportReasonCodes = [
  "harassment",
  "personal_data",
  "spam",
  "irrelevant",
  "discriminatory",
  "fraudulent",
  "other",
] as const;

export const reviewReportReasons: Record<(typeof reviewReportReasonCodes)[number], string> = {
  harassment: "Acoso o amenazas",
  personal_data: "Incluye datos personales",
  spam: "Spam o contenido repetido",
  irrelevant: "No corresponde a la transacción",
  discriminatory: "Contenido discriminatorio",
  fraudulent: "Información presuntamente fraudulenta",
  other: "Otro motivo",
};

export const reviewResolutionCodes = ["review_hidden", "no_violation", "already_hidden"] as const;

export const reviewResolutionLabels: Record<(typeof reviewResolutionCodes)[number], string> = {
  review_hidden: "Ocultar la reseña",
  no_violation: "Conservar la reseña",
  already_hidden: "Ya estaba oculta",
};

export const reviewSubmissionSchema = z.object({
  conversationId: z.uuid(),
  transactionId: z.uuid(),
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().min(5).max(1000),
});

export const reviewResponseSchema = z.object({
  reviewId: z.uuid(),
  username: z.string().regex(/^[a-z0-9_]{3,30}$/),
  response: z.string().trim().min(5).max(500),
});

export const reviewReportSchema = z.object({
  reviewId: z.uuid(),
  username: z.string().regex(/^[a-z0-9_]{3,30}$/),
  reasonCode: z.enum(reviewReportReasonCodes),
  details: z.string().trim().max(1000),
}).superRefine((input, context) => {
  if (input.reasonCode === "other" && input.details.length < 20) {
    context.addIssue({ code: "custom", path: ["details"], message: "Describe el motivo con al menos 20 caracteres." });
  }
});

export const reviewModerationSchema = z.object({
  reportId: z.uuid(),
  resolutionCode: z.enum(reviewResolutionCodes),
});

export function parseReviewSubmission(formData: FormData) {
  return reviewSubmissionSchema.safeParse({
    conversationId: formData.get("conversationId"),
    transactionId: formData.get("transactionId"),
    rating: formData.get("rating"),
    comment: formData.get("comment"),
  });
}

export function parseReviewResponse(formData: FormData) {
  return reviewResponseSchema.safeParse({
    reviewId: formData.get("reviewId"),
    username: formData.get("username"),
    response: formData.get("response"),
  });
}

export function parseReviewReport(formData: FormData) {
  return reviewReportSchema.safeParse({
    reviewId: formData.get("reviewId"),
    username: formData.get("username"),
    reasonCode: formData.get("reasonCode"),
    details: formData.get("details") ?? "",
  });
}

export function parseReviewModeration(formData: FormData) {
  return reviewModerationSchema.safeParse({
    reportId: formData.get("reportId"),
    resolutionCode: formData.get("resolutionCode"),
  });
}
