import { z } from "zod";

export const conversationMessageSchema = z.object({
  conversationId: z.string().uuid(),
  body: z.string().trim().min(1).max(2000),
  clientMessageId: z.string().uuid(),
});

export const startConversationSchema = z.object({
  listingId: z.string().uuid(),
  body: z.string().trim().min(1).max(2000),
  clientMessageId: z.string().uuid(),
});

export const conversationIdSchema = z.string().uuid();

export const archiveConversationSchema = z.object({
  conversationId: z.string().uuid(),
  archived: z.enum(["true", "false"]).transform((value) => value === "true"),
});

export const conversationReportReasonCodes = [
  "spam",
  "harassment",
  "scam",
  "unsafe_item",
  "privacy",
  "other",
] as const;

export const conversationReportSchema = z.object({
  conversationId: z.string().uuid(),
  reasonCode: z.enum(conversationReportReasonCodes),
  details: z.string().trim().max(1000),
  messageId: z.union([z.literal(""), z.string().uuid()]).transform((value) => value || null),
}).superRefine((input, context) => {
  if (input.reasonCode === "other" && input.details.length < 20) {
    context.addIssue({
      code: "custom",
      path: ["details"],
      message: "Describe el motivo con al menos 20 caracteres.",
    });
  }
});

export function parseStartConversationFormData(formData: FormData) {
  return startConversationSchema.safeParse({
    listingId: formData.get("listingId"),
    body: formData.get("body"),
    clientMessageId: formData.get("clientMessageId"),
  });
}

export function parseArchiveConversationFormData(formData: FormData) {
  return archiveConversationSchema.safeParse({
    conversationId: formData.get("conversationId"),
    archived: formData.get("archived"),
  });
}

export function parseConversationReportFormData(formData: FormData) {
  return conversationReportSchema.safeParse({
    conversationId: formData.get("conversationId"),
    reasonCode: formData.get("reasonCode"),
    details: formData.get("details") ?? "",
    messageId: formData.get("messageId") ?? "",
  });
}
