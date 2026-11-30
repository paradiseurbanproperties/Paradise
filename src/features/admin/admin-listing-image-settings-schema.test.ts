import { describe, expect, it } from "vitest";
import {
  adminListingImageLimitFormSchema,
  adminListingImageLimitMutationResultSchema,
  adminListingImageSettingsSchema,
} from "@/features/admin/admin-listing-image-settings-schema";

describe("admin listing image settings", () => {
  it("accepts bounded integer limits and a request UUID", () => {
    expect(adminListingImageLimitFormSchema.safeParse({
      maxListingImages: "1",
      clientRequestId: "98000000-0000-4000-8000-000000000001",
    }).success).toBe(true);
    expect(adminListingImageLimitFormSchema.safeParse({
      maxListingImages: "10",
      clientRequestId: "98000000-0000-4000-8000-000000000002",
    }).success).toBe(true);
  });

  it.each(["0", "11", "1.5", "", "not-a-number"])("rejects invalid limit %s", (limit) => {
    expect(adminListingImageLimitFormSchema.safeParse({
      maxListingImages: limit,
      clientRequestId: "98000000-0000-4000-8000-000000000003",
    }).success).toBe(false);
  });

  it("accepts only the documented admin DTO and mutation response shapes", () => {
    const timestamp = "2026-11-30T04:35:00.000Z";
    expect(adminListingImageSettingsSchema.safeParse({
      settings: { maxListingImages: 4, updatedAt: timestamp },
      recentChanges: [{
        eventId: "1",
        actorUsername: "admin_1",
        previousMaxListingImages: 10,
        newMaxListingImages: 4,
        changedAt: timestamp,
      }],
    }).success).toBe(true);
    expect(adminListingImageSettingsSchema.safeParse({
      settings: { maxListingImages: 4, updatedAt: timestamp, updatedBy: "98000000-0000-4000-8000-000000000004" },
      recentChanges: [],
    }).success).toBe(false);
    expect(adminListingImageLimitMutationResultSchema.safeParse({
      changed: true,
      settings: { maxListingImages: 4 },
      updatedAt: timestamp,
    }).success).toBe(true);
  });
});
