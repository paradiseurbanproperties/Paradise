import { z } from "zod";

const favoriteFormSchema = z.object({
  listingId: z.uuid(),
  returnTo: z.string().trim().max(500),
});

export type FavoriteFeedback = "added" | "removed" | "unavailable" | "error";

export function parseFavoriteFormData(formData: FormData) {
  const listingId = formData.get("listingId");
  const returnTo = formData.get("returnTo");
  const parsed = favoriteFormSchema.safeParse({
    listingId: typeof listingId === "string" ? listingId : "",
    returnTo: typeof returnTo === "string" ? returnTo : "",
  });
  if (!parsed.success) return null;

  return {
    listingId: parsed.data.listingId,
    returnTo: sanitizeFavoriteReturnPath(parsed.data.returnTo, parsed.data.listingId),
  };
}

export function sanitizeFavoriteReturnPath(value: string, listingId: string) {
  const fallback = `/publicaciones/${listingId}`;
  try {
    const url = new URL(value, "https://paradise.invalid");
    const validPath = url.pathname === "/cuenta/favoritos"
      || url.pathname === "/publicaciones"
      || /^\/publicaciones\/[0-9a-f-]{36}$/i.test(url.pathname);
    if (url.origin !== "https://paradise.invalid" || !validPath) return fallback;
    return `${url.pathname}${url.search}`;
  } catch {
    return fallback;
  }
}

export function favoriteFeedbackPath(returnTo: string, listingId: string, feedback: FavoriteFeedback) {
  const safePath = sanitizeFavoriteReturnPath(returnTo, listingId);
  const url = new URL(safePath, "https://paradise.invalid");
  url.searchParams.set("favorito", feedback);
  return `${url.pathname}${url.search}`;
}
