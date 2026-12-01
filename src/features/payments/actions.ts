"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  parseProtectedCheckoutFormData,
  parseProtectedPaymentFormData,
  parseTransactionActionFormData,
} from "@/features/payments/schemas";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

function resultObject(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

async function loadTransactionForActor(transactionId: string, role: "buyer" | "seller") {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/iniciar-sesion?next=/cuenta/mensajes");

  const { data, error } = await supabase
    .from("transactions")
    .select("id, conversation_id, listing_id, buyer_id, seller_id, status, client_request_id")
    .eq("id", transactionId)
    .maybeSingle();
  const transaction = data;
  if (error || !transaction?.conversation_id) redirect("/cuenta/mensajes?operacion=no-disponible");
  if ((role === "buyer" && transaction.buyer_id !== user.id)
      || (role === "seller" && transaction.seller_id !== user.id)) {
    redirect(`/cuenta/mensajes/${transaction.conversation_id}?operacion=no-disponible`);
  }

  return {
    supabase,
    user,
    transaction,
    destination: `/cuenta/mensajes/${transaction.conversation_id}`,
  };
}

function refreshCommerce(destination: string, listingId: string) {
  revalidatePath("/cuenta/mensajes");
  revalidatePath(destination);
  revalidatePath("/cuenta/operaciones");
  revalidatePath(`/publicaciones/${listingId}`);
  revalidatePath("/cuenta/publicaciones");
}

async function recordProtectedPayment(actorId: string, transactionId: string, clientRequestId: string) {
  const service = createSupabaseServiceClient();
  const { data, error } = await service.rpc("process_simulated_payment", {
    p_actor_user_id: actorId,
    p_transaction_id: transactionId,
    p_client_request_id: clientRequestId,
    p_scenario: "success",
  });
  const result = resultObject(data);
  return !error && result?.payment_status === "succeeded";
}

export async function confirmProtectedPurchaseAction(formData: FormData): Promise<never> {
  const parsed = parseProtectedCheckoutFormData(formData);
  if (!parsed.success) redirect("/publicaciones?compra=invalida");

  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect(`/iniciar-sesion?next=${encodeURIComponent(`/cuenta/checkout/${parsed.data.listingId}`)}`);

  const { data, error } = await supabase.rpc("start_protected_listing_purchase", {
    p_listing_id: parsed.data.listingId,
    p_expected_price_mxn_minor: parsed.data.expectedPriceMxnMinor,
    p_client_request_id: parsed.data.clientRequestId,
  });
  if (error?.code === "40001") redirect(`/publicaciones/${parsed.data.listingId}?compra=precio-cambio`);
  if (error?.code === "42501") redirect(`/publicaciones/${parsed.data.listingId}?compra=no-disponible`);
  if (error?.code === "55000") redirect(`/publicaciones/${parsed.data.listingId}?compra=espera`);
  if (error) redirect(`/publicaciones/${parsed.data.listingId}?compra=error`);

  const purchase = resultObject(data);
  if (typeof purchase?.transaction_id !== "string" || typeof purchase.transaction_status !== "string") {
    redirect(`/publicaciones/${parsed.data.listingId}?compra=error`);
  }
  const transactionId = purchase.transaction_id;
  const paymentRequestId = typeof purchase.client_request_id === "string"
    ? purchase.client_request_id
    : parsed.data.clientRequestId;

  if (purchase.transaction_status === "pending_payment") {
    const recorded = await recordProtectedPayment(user.id, transactionId, paymentRequestId);
    if (!recorded) redirect("/cuenta/operaciones?compra=pendiente");
  } else if (purchase.transaction_status !== "awaiting_delivery" && purchase.transaction_status !== "delivered") {
    redirect(`/publicaciones/${parsed.data.listingId}?compra=no-disponible`);
  }

  refreshCommerce(`/cuenta/operaciones`, parsed.data.listingId);
  redirect("/cuenta/operaciones?compra=retenida");
}

export async function confirmProtectedPaymentAction(formData: FormData): Promise<never> {
  const parsed = parseProtectedPaymentFormData(formData);
  if (!parsed.success) redirect("/cuenta/mensajes?pago=invalido");

  const { user, transaction, destination } = await loadTransactionForActor(parsed.data.transactionId, "buyer");
  if (transaction.status !== "pending_payment") redirect(`${destination}?pago=cerrado`);
  const recorded = await recordProtectedPayment(user.id, transaction.id, parsed.data.clientRequestId);
  if (!recorded) redirect(`${destination}?pago=error`);

  refreshCommerce(destination, transaction.listing_id);
  redirect(`${destination}?pago=retenido`);
}

export async function retryProtectedPurchaseAction(formData: FormData): Promise<never> {
  const parsed = parseTransactionActionFormData(formData);
  if (!parsed.success) redirect("/cuenta/operaciones?compra=invalida");
  const { user, transaction, destination } = await loadTransactionForActor(parsed.data.transactionId, "buyer");
  if (transaction.status !== "pending_payment" || !transaction.client_request_id) {
    redirect("/cuenta/operaciones?compra=no-disponible");
  }
  const recorded = await recordProtectedPayment(user.id, transaction.id, transaction.client_request_id);
  if (!recorded) redirect("/cuenta/operaciones?compra=pendiente");
  refreshCommerce(destination, transaction.listing_id);
  redirect("/cuenta/operaciones?compra=retenida");
}

export async function markTransactionDeliveredAction(formData: FormData): Promise<never> {
  const parsed = parseTransactionActionFormData(formData);
  if (!parsed.success) redirect("/cuenta/mensajes?operacion=invalida");

  const { supabase, transaction, destination } = await loadTransactionForActor(parsed.data.transactionId, "seller");
  const { data, error } = await supabase.rpc("mark_market_transaction_delivered", {
    p_transaction_id: transaction.id,
  });
  if (error?.code === "42501") redirect(`${destination}?operacion=no-disponible`);
  if (error?.code === "55000") redirect(`${destination}?operacion=cerrada`);
  const result = resultObject(data);
  if (error || !result || result.status !== "delivered") redirect(`${destination}?operacion=error`);

  refreshCommerce(destination, transaction.listing_id);
  redirect(`${destination}?operacion=entregada`);
}

export async function completeMarketTransactionAction(formData: FormData): Promise<never> {
  const parsed = parseTransactionActionFormData(formData);
  if (!parsed.success) redirect("/cuenta/mensajes?operacion=invalida");

  const { supabase, transaction, destination } = await loadTransactionForActor(parsed.data.transactionId, "buyer");
  const { data, error } = await supabase.rpc("complete_market_transaction", {
    p_transaction_id: transaction.id,
  });
  if (error?.code === "42501") redirect(`${destination}?operacion=no-disponible`);
  if (error?.code === "55000") redirect(`${destination}?operacion=cerrada`);
  const result = resultObject(data);
  if (error || !result || result.status !== "completed") redirect(`${destination}?operacion=error`);

  refreshCommerce(destination, transaction.listing_id);
  redirect(parsed.data.returnTo === "history"
    ? "/cuenta/operaciones?operacion=completada"
    : `${destination}?operacion=completada`);
}
