"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { parseRefundFormData, parseSimulatedPaymentFormData, parseTransactionActionFormData } from "@/features/payments/schemas";
import { simulatedPaymentProvider } from "@/features/payments/provider";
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
    .select("id, conversation_id, listing_id, buyer_id, seller_id, status")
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
  revalidatePath(`/publicaciones/${listingId}`);
  revalidatePath("/cuenta/publicaciones");
}

export async function simulatePaymentAction(formData: FormData): Promise<never> {
  const parsed = parseSimulatedPaymentFormData(formData);
  if (!parsed.success) redirect("/cuenta/mensajes?pago=invalido");

  const { user, transaction, destination } = await loadTransactionForActor(parsed.data.transactionId, "buyer");
  if (transaction.status !== "pending_payment") redirect(`${destination}?pago=cerrado`);

  const outcome = await simulatedPaymentProvider.executeScenario(parsed.data.scenario);
  const service = createSupabaseServiceClient();
  const { data, error } = await service.rpc("process_simulated_payment", {
    p_actor_user_id: user.id,
    p_transaction_id: transaction.id,
    p_client_request_id: parsed.data.clientRequestId,
    p_scenario: outcome.scenario,
  });

  if (error?.code === "42501") redirect(`${destination}?pago=no-disponible`);
  if (error?.code === "55000") redirect(`${destination}?pago=cerrado`);
  if (error) redirect(`${destination}?pago=error`);

  const result = resultObject(data);
  const status = result?.payment_status;
  const statusQuery = status === "succeeded" ? "simulado"
    : status === "failed" ? "fallido"
      : status === "pending" ? "pendiente"
        : status === "cancelled" ? "cancelado"
          : null;
  if (!statusQuery) redirect(`${destination}?pago=error`);

  refreshCommerce(destination, transaction.listing_id);
  redirect(`${destination}?pago=${statusQuery}`);
}

export async function refundSimulatedPaymentAction(formData: FormData): Promise<never> {
  const parsed = parseRefundFormData(formData);
  if (!parsed.success) redirect("/cuenta/mensajes?reembolso=invalido");

  const { user, transaction, destination } = await loadTransactionForActor(parsed.data.transactionId, "buyer");
  if (transaction.status !== "awaiting_delivery") redirect(`${destination}?reembolso=no-disponible`);

  const service = createSupabaseServiceClient();
  const { data, error } = await service.rpc("refund_simulated_payment", {
    p_actor_user_id: user.id,
    p_transaction_id: transaction.id,
    p_client_request_id: parsed.data.clientRequestId,
  });
  if (error?.code === "42501") redirect(`${destination}?reembolso=no-disponible`);
  if (error?.code === "55000") redirect(`${destination}?reembolso=cerrado`);
  if (error) redirect(`${destination}?reembolso=error`);

  const result = resultObject(data);
  if (result?.status !== "succeeded" || result?.mode !== "simulated") {
    redirect(`${destination}?reembolso=error`);
  }

  refreshCommerce(destination, transaction.listing_id);
  redirect(`${destination}?reembolso=simulado`);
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
  redirect(`${destination}?operacion=completada`);
}
