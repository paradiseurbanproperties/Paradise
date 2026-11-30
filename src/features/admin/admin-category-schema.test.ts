import { describe, expect, it } from "vitest";
import {
  adminCategoryConfigurationSchema,
  adminCategoryFormSchema,
} from "@/features/admin/admin-category-schema";

const categoryId = "a1000000-0000-4000-8000-000000000001";
const requestId = "a1000000-0000-4000-8000-000000000002";

describe("admin category configuration contracts", () => {
  it("parses the minimized category list and append-only change events", () => {
    expect(adminCategoryConfigurationSchema.safeParse({
      categories: [{
        id: categoryId,
        name: "Libros",
        slug: "libros",
        description: "Libros usados y reutilizables.",
        sortOrder: 10,
        isActive: true,
        inUseListingCount: "0",
      }],
      recentChanges: [{
        eventId: "1",
        categoryId,
        categoryName: "Libros",
        actorUsername: "admin_paradise",
        action: "updated",
        previousValues: {
          name: "Libros usados",
          slug: "libros-usados",
          description: "",
          sortOrder: 11,
          isActive: true,
        },
        newValues: {
          name: "Libros",
          slug: "libros",
          description: "Libros usados y reutilizables.",
          sortOrder: 10,
          isActive: true,
        },
        createdAt: "2026-11-30T12:00:00Z",
      }],
    }).success).toBe(true);
  });

  it("normalizes an existing category form into bounded database values", () => {
    expect(adminCategoryFormSchema.parse({
      categoryId,
      name: "  Libros  ",
      slug: "libros",
      description: "  Reutilización editorial. ",
      sortOrder: "12",
      isActive: "true",
      clientRequestId: requestId,
    })).toEqual({
      categoryId,
      name: "Libros",
      slug: "libros",
      description: "Reutilización editorial.",
      sortOrder: 12,
      isActive: true,
      clientRequestId: requestId,
    });
  });

  it("rejects invalid slugs, sort orders, UUIDs, and unexpected fields", () => {
    const valid = {
      categoryId: "",
      name: "Hogar",
      slug: "hogar",
      description: "",
      sortOrder: "0",
      isActive: "true",
      clientRequestId: requestId,
    };
    expect(adminCategoryFormSchema.safeParse({ ...valid, slug: "Hogar / Decoración" }).success).toBe(false);
    expect(adminCategoryFormSchema.safeParse({ ...valid, sortOrder: "32768" }).success).toBe(false);
    expect(adminCategoryFormSchema.safeParse({ ...valid, clientRequestId: "invalid" }).success).toBe(false);
    expect(adminCategoryFormSchema.safeParse({ ...valid, extra: "ignored?" }).success).toBe(false);
  });
});
