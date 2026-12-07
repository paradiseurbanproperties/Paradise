"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getAdminAal2Context, hasAdminPermission } from "@/features/admin/authorization";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { parseDonationOfferForm, parseDonationRequestForm, parseOrganizationForm } from "./schemas";

export async function registerOrganizationAction(formData: FormData): Promise<never> {
  const parsed = parseOrganizationForm(formData);
  if (!parsed.success) redirect("/cuenta/donaciones?estado=datos-invalidos");
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/iniciar-sesion?next=/cuenta/donaciones");
  const { error } = await supabase.from("organizations").insert({
    owner_id: user.id,
    name: parsed.data.name,
    organization_type: parsed.data.organizationType,
    website: parsed.data.website || null,
    municipality: parsed.data.municipality,
    state: parsed.data.state,
  });
  if (error) redirect("/cuenta/donaciones?estado=registro-error");
  revalidatePath("/cuenta/donaciones");
  redirect("/cuenta/donaciones?estado=en-revision");
}

export async function createDonationRequestAction(formData: FormData): Promise<never> {
  const parsed = parseDonationRequestForm(formData);
  if (!parsed.success) redirect("/cuenta/donaciones?estado=solicitud-invalida");
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/iniciar-sesion?next=/cuenta/donaciones");
  const { data: organizations } = await supabase.rpc("get_my_organization");
  const organization = organizations?.[0];
  if (!organization || organization.verification_status !== "approved") redirect("/cuenta/donaciones?estado=institucion-pendiente");
  const { error } = await supabase.from("donation_requests").insert({
    organization_id: organization.id,
    title: parsed.data.title,
    description: parsed.data.description,
    material_type: parsed.data.materialType,
    quantity: parsed.data.quantity,
    unit: parsed.data.unit,
  });
  if (error) redirect("/cuenta/donaciones?estado=solicitud-error");
  revalidatePath("/donaciones");
  revalidatePath("/cuenta/donaciones");
  redirect("/cuenta/donaciones?estado=solicitud-publicada");
}

export async function createDonationOfferAction(formData: FormData): Promise<never> {
  const parsed = parseDonationOfferForm(formData);
  if (!parsed.success) redirect("/donaciones?estado=oferta-invalida");
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/iniciar-sesion?next=${encodeURIComponent("/donaciones")}`);
  const { error } = await supabase.rpc("submit_donation_offer", {
    p_request_id: parsed.data.requestId,
    p_quantity: parsed.data.quantity,
    p_note: parsed.data.note || undefined,
  });
  if (error) redirect("/donaciones?estado=oferta-no-disponible");
  revalidatePath("/donaciones");
  revalidatePath("/cuenta/donaciones");
  redirect("/cuenta/donaciones?estado=oferta-enviada");
}

export async function transitionDonationOfferAction(formData: FormData): Promise<never> {
  const parsed = z.object({
    offerId: z.string().uuid(),
    action: z.enum(["accept", "reject", "mark_delivered", "confirm_received", "withdraw"]),
    quantityUtilized: z.union([z.literal(""), z.string().regex(/^\d{1,10}(?:\.\d{1,3})?$/)]).optional().default(""),
  }).safeParse({
    offerId: formData.get("offerId"),
    action: formData.get("action"),
    quantityUtilized: formData.get("quantityUtilized") ?? "",
  });
  if (!parsed.success) redirect("/cuenta/donaciones?estado=accion-invalida");
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/iniciar-sesion?next=/cuenta/donaciones");
  const { error } = await supabase.rpc("transition_donation_offer", {
    p_offer_id: parsed.data.offerId,
    p_action: parsed.data.action,
    p_utilized_quantity: parsed.data.action === "confirm_received" ? Number(parsed.data.quantityUtilized || "0") : undefined,
  });
  if (error) redirect("/cuenta/donaciones?estado=accion-no-disponible");
  revalidatePath("/cuenta/donaciones");
  revalidatePath("/donaciones");
  redirect("/cuenta/donaciones?estado=actualizado");
}

export async function reviewOrganizationAction(formData: FormData): Promise<never> {
  const parsed = z.object({ organizationId: z.string().uuid(), decision: z.enum(["approved", "rejected"]) }).safeParse({
    organizationId: formData.get("organizationId"),
    decision: formData.get("decision"),
  });
  if (!parsed.success) redirect("/admin/instituciones?estado=datos-invalidos");
  const context = await getAdminAal2Context();
  if (!context.user) redirect("/iniciar-sesion?next=/admin/instituciones");
  if (!hasAdminPermission(context, "moderation")) redirect("/");
  if (!context.isAal2) redirect("/cuenta/seguridad?mfa=required");
  const { error } = await context.supabase.from("organizations").update({
    verification_status: parsed.data.decision,
    reviewed_at: new Date().toISOString(),
    reviewed_by: context.user.id,
  }).eq("id", parsed.data.organizationId).eq("verification_status", "pending");
  if (error) redirect("/admin/instituciones?estado=error");
  revalidatePath("/admin/instituciones");
  revalidatePath("/cuenta/donaciones");
  revalidatePath("/donaciones");
  redirect("/admin/instituciones?estado=guardado");
}
