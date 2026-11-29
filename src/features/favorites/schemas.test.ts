import { describe, expect, it } from "vitest";
import { favoriteFeedbackPath, parseFavoriteFormData, sanitizeFavoriteReturnPath } from "@/features/favorites/schemas";

const listingId = "94100000-0000-4000-8000-000000000002";

describe("favorite form paths", () => {
  it("keeps only same-origin catalog paths and their filters", () => {
    expect(sanitizeFavoriteReturnPath("/publicaciones?q=mesa&page=2", listingId)).toBe("/publicaciones?q=mesa&page=2");
    expect(sanitizeFavoriteReturnPath(`https://attacker.test/${listingId}`, listingId)).toBe(`/publicaciones/${listingId}`);
    expect(sanitizeFavoriteReturnPath("//attacker.test/publicaciones", listingId)).toBe(`/publicaciones/${listingId}`);
    expect(sanitizeFavoriteReturnPath("/cuenta?next=https://attacker.test", listingId)).toBe(`/publicaciones/${listingId}`);
    expect(sanitizeFavoriteReturnPath("/cuenta/favoritos", listingId)).toBe("/cuenta/favoritos");
  });

  it("validates IDs and returns a controlled feedback path", () => {
    const formData = new FormData();
    formData.set("listingId", listingId);
    formData.set("returnTo", "/publicaciones?q=mesa");
    expect(parseFavoriteFormData(formData)).toEqual({ listingId, returnTo: "/publicaciones?q=mesa" });
    expect(favoriteFeedbackPath("/publicaciones?q=mesa", listingId, "added")).toBe("/publicaciones?q=mesa&favorito=added");
    expect(favoriteFeedbackPath("/cuenta/favoritos", listingId, "removed")).toBe("/cuenta/favoritos?favorito=removed");

    formData.set("listingId", "invalid");
    expect(parseFavoriteFormData(formData)).toBeNull();
  });
});
