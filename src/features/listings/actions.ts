"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { AuthActionState } from "@/features/auth/action-state";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { parseListingApproximateLocation, parseListingFormData } from "@/features/listings/schemas";
import { getAdminAal2Context, hasAdminPermission } from "@/features/admin/authorization";
import { parseListingTransitionFormData } from "@/features/listings/policy-schemas";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

function invalidFields(error: { flatten: () => { fieldErrors: Record<string, string[] | undefined> } }): AuthActionState {
  const fieldErrors = Object.fromEntries(
    Object.entries(error.flatten().fieldErrors).filter((entry): entry is [string, string[]] => Boolean(entry[1]?.length)),
  );
  return { status: "error", message: "Revisa los campos marcados.", fieldErrors };
}

async function getSignedInUser() {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  return error ? { supabase, user: null } : { supabase, user };
}

export async function createListingAction(
  _previous: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const parsed = parseListingFormData(formData);
  if (!parsed.success) return invalidFields(parsed.error);
  const approximateLocation = parseListingApproximateLocation(formData);
  if (!approximateLocation.success) return { status: "error", message: "Revisa el punto del mapa: selecciona una zona válida o quítala antes de guardar." };

  const { supabase, user } = await getSignedInUser();
  if (!user) return { status: "error", message: "Inicia sesión para guardar un borrador." };

  const { data, error } = await supabase
    .from("listings")
    .insert(parsed.data)
    .select("id")
    .single();

  if (error || !data) {
    return { status: "error", message: "No pudimos guardar el borrador. Revisa la categoría e inténtalo de nuevo." };
  }

  if (approximateLocation.data) {
    const { error: locationError } = await supabase.rpc("set_my_listing_approximate_location", {
      p_listing_id: data.id,
      p_latitude: approximateLocation.data.latitude,
      p_longitude: approximateLocation.data.longitude,
    });
    if (locationError) redirect(`/cuenta/publicaciones/${data.id}/editar?created=1&location=error`);
  }

  revalidatePath("/cuenta/publicaciones");
  redirect(`/cuenta/publicaciones/${data.id}/editar?created=1`);
}

export async function duplicateListingAction(listingId: string, _formData: FormData): Promise<never> {
  void _formData;
  const id = z.string().uuid().safeParse(listingId);
  if (!id.success) redirect("/cuenta/publicaciones?duplicate=unavailable");

  const { supabase, user } = await getSignedInUser();
  if (!user) redirect("/iniciar-sesion?next=/cuenta/publicaciones");

  const { data: source, error: sourceError } = await supabase
    .from("listings")
    .select("category_id, title, description, brand, physical_condition, circularity_type, price_mxn_minor, weight_grams, municipality, state, delivery_options, is_price_negotiable")
    .eq("id", id.data)
    .eq("seller_id", user.id)
    .maybeSingle();

  if (sourceError || !source) redirect("/cuenta/publicaciones?duplicate=unavailable");

  const { data: activeCategory, error: categoryError } = await supabase
    .from("categories")
    .select("id")
    .eq("id", source.category_id)
    .eq("is_active", true)
    .maybeSingle();
  if (categoryError || !activeCategory) redirect("/cuenta/publicaciones?duplicate=category-unavailable");

  const title = Array.from(`Copia de ${source.title}`).slice(0, 100).join("");
  const { data: duplicate, error: duplicateError } = await supabase
    .from("listings")
    .insert({ ...source, title })
    .select("id")
    .single();

  if (duplicateError || !duplicate) redirect("/cuenta/publicaciones?duplicate=error");

  revalidatePath("/cuenta/publicaciones");
  redirect(`/cuenta/publicaciones/${duplicate.id}/editar?duplicated=1`);
}

export async function updateListingAction(
  listingId: string,
  _previous: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const id = z.string().uuid().safeParse(listingId);
  if (!id.success) return { status: "error", message: "La publicación no es válida." };

  const parsed = parseListingFormData(formData);
  if (!parsed.success) return invalidFields(parsed.error);
  const approximateLocation = parseListingApproximateLocation(formData);
  if (!approximateLocation.success) return { status: "error", message: "Revisa el punto del mapa: selecciona una zona válida o quítala antes de guardar." };

  const { supabase, user } = await getSignedInUser();
  if (!user) return { status: "error", message: "Inicia sesión para editar esta publicación." };

  const { data, error } = await supabase
    .from("listings")
    .update(parsed.data)
    .eq("id", id.data)
    .eq("seller_id", user.id)
    .select("id")
    .maybeSingle();

  if (error || !data) {
    return { status: "error", message: "No se guardaron los cambios. La publicación puede estar en revisión o ya no ser editable." };
  }

  const locationResult = approximateLocation.data
    ? await supabase.rpc("set_my_listing_approximate_location", {
      p_listing_id: id.data,
      p_latitude: approximateLocation.data.latitude,
      p_longitude: approximateLocation.data.longitude,
    })
    : await supabase.rpc("clear_my_listing_approximate_location", { p_listing_id: id.data });
  if (locationResult.error) {
    return { status: "error", message: "Los datos del artículo se guardaron, pero no se actualizó el mapa. Elige de nuevo la zona y guarda otra vez." };
  }

  revalidatePath("/cuenta/publicaciones");
  revalidatePath(`/cuenta/publicaciones/${id.data}/editar`);
  return { status: "success", message: "Cambios guardados." };
}

export async function transitionListingAction(
  _previous: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const parsed = parseListingTransitionFormData(formData);
  if (!parsed.success) {
    const requiresAcceptance = parsed.error.issues.some((issue) => issue.path.includes("policyAccepted"));
    return {
      status: "error",
      message: requiresAcceptance
        ? "Acepta la Política de publicaciones para enviar el artículo a revisión."
        : "La acción solicitada no es válida.",
    };
  }

  const { supabase, user } = await getSignedInUser();
  if (!user) return { status: "error", message: "Inicia sesión para administrar la publicación." };

  if (parsed.data.action === "submit_for_review") {
    let acceptanceError: { code?: string } | null = null;
    try {
      const service = createSupabaseServiceClient();
      const result = await service.rpc("accept_current_listing_policy", { p_user_id: user.id });
      acceptanceError = result.error;
    } catch {
      return { status: "error", message: "No se pudo guardar la aceptación de la política. Inténtalo de nuevo más tarde." };
    }
    if (acceptanceError) {
      return { status: "error", message: "No se pudo guardar la aceptación de la política. Actualiza la página e inténtalo de nuevo." };
    }
  }

  const { error } = await supabase.rpc("transition_listing", {
    p_listing_id: parsed.data.listingId,
    p_action: parsed.data.action,
  });
  if (error) {
    const message = parsed.data.action === "submit_for_review"
      ? "Para enviar a revisión necesitas correo confirmado, identidad aprobada y una cuenta activa."
      : "No se pudo cambiar el estado de esta publicación.";
    return { status: "error", message };
  }

  revalidatePath("/cuenta/publicaciones");
  revalidatePath(`/cuenta/publicaciones/${parsed.data.listingId}/editar`);
  return { status: "success", message: "Estado actualizado." };
}

export async function moderateListingAction(formData: FormData): Promise<never> {
  const parsed = z.object({
    listingId: z.string().uuid(),
    action: z.enum(["approve", "reject"]),
    reasonCode: z.enum(["prohibited_item", "incomplete_listing", "image_policy", "other"]).optional(),
  }).superRefine((value, context) => {
    if (value.action === "reject" && !value.reasonCode) {
      context.addIssue({ code: "custom", path: ["reasonCode"], message: "Selecciona el motivo de rechazo." });
    }
  }).safeParse({
    listingId: formData.get("listingId"),
    action: formData.get("action"),
    reasonCode: formData.get("reasonCode") || undefined,
  });

  if (!parsed.success) redirect("/admin/publicaciones?review=invalid");

  const context = await getAdminAal2Context();
  if (!context.user) redirect("/iniciar-sesion?next=/admin/publicaciones");
  if (!hasAdminPermission(context, "moderation")) redirect("/");
  if (!context.isAal2) redirect("/cuenta/seguridad?mfa=required");

  const { error } = await context.supabase.rpc("transition_listing", {
    p_listing_id: parsed.data.listingId,
    p_action: parsed.data.action,
    p_reason_code: parsed.data.action === "reject" ? parsed.data.reasonCode : undefined,
  });

  if (error) redirect("/admin/publicaciones?review=error");

  revalidatePath("/admin/publicaciones");
  revalidatePath("/cuenta/publicaciones");
  redirect("/admin/publicaciones?review=saved");
}
