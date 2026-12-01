import { describe, expect, it } from "vitest";
import {
  archiveConversationSchema,
  conversationMessageSchema,
  conversationReportSchema,
  startConversationSchema,
} from "@/features/messaging/schemas";

const conversationId = "96200000-0000-4000-8000-000000000001";
const listingId = "96100000-0000-4000-8000-000000000001";
const messageId = "96200000-0000-4000-8000-000000000002";

describe("messaging input schemas", () => {
  it("accepts a bounded initial message and an idempotency UUID", () => {
    expect(startConversationSchema.safeParse({ listingId, body: "  Hola  ", clientMessageId: messageId })).toMatchObject({
      success: true,
      data: { body: "Hola" },
    });
  });

  it("validates a volume quote quantity and reserves message space", () => {
    expect(startConversationSchema.safeParse({ listingId, body: "Me interesan las piezas.", clientMessageId: messageId, quoteQuantity: "12" }).success).toBe(true);
    expect(startConversationSchema.safeParse({ listingId, body: "x".repeat(1801), clientMessageId: messageId, quoteQuantity: "12" }).success).toBe(false);
    expect(startConversationSchema.safeParse({ listingId, body: "Hola", clientMessageId: messageId, quoteQuantity: "1.5" }).success).toBe(false);
  });

  it("rejects blank, oversized, malformed, or unkeyed messages", () => {
    expect(conversationMessageSchema.safeParse({ conversationId, body: "   ", clientMessageId: messageId }).success).toBe(false);
    expect(conversationMessageSchema.safeParse({ conversationId, body: "x".repeat(2001), clientMessageId: messageId }).success).toBe(false);
    expect(conversationMessageSchema.safeParse({ conversationId, body: "Hola", clientMessageId: "no-uuid" }).success).toBe(false);
  });

  it("converts archive controls and enforces detail for other reports", () => {
    expect(archiveConversationSchema.parse({ conversationId, archived: "false" }).archived).toBe(false);
    expect(conversationReportSchema.safeParse({ conversationId, reasonCode: "other", details: "Muy breve", messageId: "" }).success).toBe(false);
    expect(conversationReportSchema.parse({ conversationId, reasonCode: "spam", details: "", messageId: "" }).messageId).toBeNull();
  });
});
