"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { parseCancelTransactionFormData, parseCreateOfferFormData, parseExternalCloseFormData, parseRespondToOfferFormData } from "@/features/offers/schemas";

function resultObject(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

export async function createListingOfferAction(formData: FormData): Promise<never> {
  const parsed = parseCreateOfferFormData(formData);
  if (!parsed.success) redirect("/cuenta/mensajes?oferta=invalida");

  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/iniciar-sesion?next=/cuenta/mensajes");

  const { data, error } = await supabase.rpc("create_listing_offer", {
    p_conversation_id: parsed.data.conversationId,
    p_amount_mxn_minor: parsed.data.amountMxn,
    p_client_request_id: parsed.data.clientRequestId,
    ...(parsed.data.parentOfferId ? { p_parent_offer_id: parsed.data.parentOfferId } : {}),
  });

  const destination = `/cuenta/mensajes/${parsed.data.conversationId}`;
  if (error?.code === "42501") redirect(`${destination}?oferta=no-disponible`);
  if (error?.code === "55000") redirect(`${destination}?oferta=pendiente`);
  if (error) redirect(`${destination}?oferta=error`);

  const result = resultObject(data);
  if (!result || typeof result.offer_id !== "string") redirect(`${destination}?oferta=error`);
  if (result.status === "expired") redirect(`${destination}?oferta=expirada`);

  revalidatePath("/cuenta/mensajes");
  revalidatePath(destination);
  redirect(`${destination}?oferta=${parsed.data.parentOfferId ? "contraoferta" : "enviada"}`);
}

export async function respondToListingOfferAction(formData: FormData): Promise<never> {
  const parsed = parseRespondToOfferFormData(formData);
  if (!parsed.success) redirect("/cuenta/mensajes?oferta=invalida");

  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/iniciar-sesion?next=/cuenta/mensajes");

  const { data: offer, error: offerError } = await supabase
    .from("offers")
    .select("conversation_id")
    .eq("id", parsed.data.offerId)
    .maybeSingle();
  if (offerError || !offer) redirect("/cuenta/mensajes?oferta=no-disponible");
  const destination = `/cuenta/mensajes/${offer.conversation_id}`;

  const { data, error } = await supabase.rpc("respond_to_listing_offer", {
    p_offer_id: parsed.data.offerId,
    p_action: parsed.data.action,
  });
  const result = resultObject(data);

  if (error?.code === "42501") redirect(`${destination}?oferta=no-disponible`);
  if (error?.code === "55000") redirect(`${destination}?oferta=cerrada`);
  if (error || !result) redirect(`${destination}?oferta=error`);
  if (result.status === "expired") redirect(`${destination}?oferta=expirada`);
  revalidatePath("/cuenta/mensajes");
  revalidatePath(destination);
  redirect(`${destination}?oferta=${parsed.data.action === "accept" ? "aceptada" : parsed.data.action === "reject" ? "rechazada" : "retirada"}`);
}

export async function cancelMarketTransactionAction(formData: FormData): Promise<never> {
  const parsed = parseCancelTransactionFormData(formData);
  if (!parsed.success) {
    redirect("/cuenta/mensajes?operacion=invalida");
  }
  const transactionId = parsed.data.transactionId;

  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/iniciar-sesion?next=/cuenta/mensajes");

  const { data: transaction, error: transactionError } = await supabase
    .from("transactions")
    .select("conversation_id, listing_id")
    .eq("id", transactionId)
    .maybeSingle();
  if (transactionError || !transaction?.conversation_id) redirect("/cuenta/mensajes?operacion=no-disponible");
  const destination = `/cuenta/mensajes/${transaction.conversation_id}`;

  const { error } = await supabase.rpc("cancel_market_transaction", {
    p_transaction_id: transactionId,
  });
  if (error?.code === "42501") redirect(`${destination}?operacion=no-disponible`);
  if (error?.code === "55000") redirect(`${destination}?operacion=cerrada`);
  if (error) redirect(`${destination}?operacion=error`);

  revalidatePath("/cuenta/mensajes");
  revalidatePath(destination);
  revalidatePath(`/publicaciones/${transaction.listing_id}`);
  revalidatePath("/cuenta/publicaciones");
  redirect(`${destination}?operacion=cancelada`);
}

export async function closeListingExternallyAction(formData: FormData): Promise<never> {
  const parsed = parseExternalCloseFormData(formData);
  if (!parsed.success) redirect("/cuenta/publicaciones?externa=invalida");

  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/iniciar-sesion?next=/cuenta/publicaciones");

  const { data, error } = await supabase.rpc("close_listing_externally", {
    p_listing_id: parsed.data.listingId,
    p_reported_amount_mxn_minor: parsed.data.amountMxn,
    p_client_request_id: parsed.data.clientRequestId,
  });
  const result = resultObject(data);
  if (error?.code === "42501") redirect("/cuenta/publicaciones?externa=no-disponible");
  if (error?.code === "23505") redirect("/cuenta/publicaciones?externa=conflicto");
  if (error || !result || typeof result.transaction_id !== "string") {
    redirect("/cuenta/publicaciones?externa=error");
  }

  revalidatePath("/cuenta/publicaciones");
  revalidatePath(`/publicaciones/${parsed.data.listingId}`);
  redirect("/cuenta/publicaciones?externa=registrada");
}
