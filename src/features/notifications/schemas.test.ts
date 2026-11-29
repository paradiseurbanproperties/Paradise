import { describe, expect, it } from "vitest";
import { notificationIdSchema } from "@/features/notifications/schemas";

describe("notificationIdSchema", () => {
  it("accepts a UUID", () => {
    expect(notificationIdSchema.safeParse("6d1555f4-e67e-498e-920c-77a9e9a9c772").success).toBe(true);
  });

  it("rejects an arbitrary notification identifier", () => {
    expect(notificationIdSchema.safeParse("123-not-a-uuid").success).toBe(false);
  });
});
