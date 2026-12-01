"use server";

import { z } from "zod";
import { getCurrentPublicIdentity } from "@/features/auth/dal";
import { getFavoriteListingIds } from "@/features/favorites/repository";
import { roundCoordinatesForSharing } from "@/features/search/geolocation";
import { searchMarketplaceListingsNearby, type NearbyMarketplaceListing } from "@/features/search/repository";
import { parseMarketplaceFilters } from "@/features/search/schemas";

const nearbyRequestSchema = z.object({
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
  radiusKm: z.union([z.literal(1), z.literal(5), z.literal(10), z.literal(25), z.literal(50)]),
  filters: z.record(z.string(), z.string().max(120)).refine((filters) => Object.keys(filters).length <= 16),
});

export type NearbySearchActionResult =
  | { status: "error"; message: string }
  | {
      status: "success";
      listings: NearbyMarketplaceListing[];
      totalCount: number;
      pageSize: number;
      page: number;
      isAuthenticated: boolean;
      favoriteIds: string[];
      ownListingIds: string[];
    };

export async function searchNearbyAction(input: unknown): Promise<NearbySearchActionResult> {
  const parsedInput = nearbyRequestSchema.safeParse(input);
  if (!parsedInput.success) return { status: "error", message: "Revisa el radio y los filtros de búsqueda." };

  const parsedFilters = parseMarketplaceFilters(parsedInput.data.filters);
  if (parsedFilters.invalid) return { status: "error", message: "Algunos filtros dejaron de ser válidos. Actualiza la página." };

  try {
    const coordinates = roundCoordinatesForSharing(parsedInput.data.latitude, parsedInput.data.longitude);
    const [result, identity] = await Promise.all([
      searchMarketplaceListingsNearby(parsedFilters.filters, coordinates, parsedInput.data.radiusKm),
      getCurrentPublicIdentity(),
    ]);
    const favoriteIds = identity
      ? await getFavoriteListingIds(identity.userId, result.listings.map(({ id }) => id))
      : new Set<string>();
    const ownListingIds = identity
      ? result.listings.filter(({ seller_username }) => seller_username === identity.profile.username).map(({ id }) => id)
      : [];

    return {
      status: "success",
      listings: result.listings,
      totalCount: result.totalCount,
      pageSize: result.pageSize,
      page: result.page,
      isAuthenticated: Boolean(identity),
      favoriteIds: Array.from(favoriteIds),
      ownListingIds,
    };
  } catch {
    return { status: "error", message: "No pudimos buscar artículos cercanos. Inténtalo de nuevo." };
  }
}
