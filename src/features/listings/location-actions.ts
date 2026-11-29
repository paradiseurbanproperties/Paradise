"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { AuthActionState } from "@/features/auth/action-state";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const coordinateField = z.string()
  .trim()
  .regex(/^-?\d{1,3}(?:\.\d{1,2})?$/, "Usa una coordenada aproximada con hasta dos decimales.")
  .transform(Number);

const locationInputSchema = z.object({
  listingId: z.string().uuid(),
  latitude: coordinateField.refine((value) => value >= -90 && value <= 90, "La latitud está fuera de rango."),
  longitude: coordinateField.refine((value) => value >= -180 && value <= 180, "La longitud está fuera de rango."),
});

const clearInputSchema = z.object({ listingId: z.string().uuid() });

async function getUserClient() {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  return error ? { supabase, user: null } : { supabase, user };
}

export async function saveListingApproximateLocationAction(
  _previous: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const parsed = locationInputSchema.safeParse({
    listingId: formData.get("listingId"),
    latitude: formData.get("latitude"),
    longitude: formData.get("longitude"),
  });
  if (!parsed.success) return { status: "error", message: "Selecciona una zona aproximada válida." };

  const { supabase, user } = await getUserClient();
  if (!user) return { status: "error", message: "Inicia sesión para guardar la zona de esta publicación." };

  const { error } = await supabase.rpc("set_my_listing_approximate_location", {
    p_listing_id: parsed.data.listingId,
    p_latitude: parsed.data.latitude,
    p_longitude: parsed.data.longitude,
  });
  if (error) return { status: "error", message: "No se guardó la zona aproximada. Confirma que el artículo siga activo e inténtalo de nuevo." };

  revalidatePath(`/cuenta/publicaciones/${parsed.data.listingId}/editar`);
  revalidatePath("/publicaciones");
  return { status: "success", message: "La zona aproximada quedó guardada para esta publicación." };
}

export async function clearListingApproximateLocationAction(
  _previous: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const parsed = clearInputSchema.safeParse({ listingId: formData.get("listingId") });
  if (!parsed.success) return { status: "error", message: "La publicación no es válida." };

  const { supabase, user } = await getUserClient();
  if (!user) return { status: "error", message: "Inicia sesión para quitar la zona de esta publicación." };

  const { error } = await supabase.rpc("clear_my_listing_approximate_location", {
    p_listing_id: parsed.data.listingId,
  });
  if (error) return { status: "error", message: "No se pudo quitar la zona aproximada. Inténtalo de nuevo." };

  revalidatePath(`/cuenta/publicaciones/${parsed.data.listingId}/editar`);
  revalidatePath("/publicaciones");
  return { status: "success", message: "La zona aproximada se quitó de esta publicación." };
}
