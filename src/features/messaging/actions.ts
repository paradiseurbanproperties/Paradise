"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import {
  conversationIdSchema,
  conversationMessageSchema,
  parseArchiveConversationFormData,
  parseConversationReportFormData,
  parseStartConversationFormData,
} from "@/features/messaging/schemas";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const setBlockedSchema = z.object({
  conversationId: z.string().uuid(),
  blocked: z.enum(["true", "false"]).transform((value) => value === "true"),
});

export type SendMessageResult =
  | { status: "success"; message: { id: string; senderId: string; body: string; createdAt: string } }
  | { status: "error"; reason: "invalid" | "unauthorized" | "unavailable" | "rate_limited" | "failed"; message: string };

export async function startListingConversationAction(formData: FormData): Promise<never> {
  const parsed = parseStartConversationFormData(formData);
  if (!parsed.success) redirect("/publicaciones?conversacion=invalid");

  const listingPath = `/publicaciones/${parsed.data.listingId}`;
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    redirect(`/iniciar-sesion?next=${encodeURIComponent(listingPath)}`);
  }

  let messageBody = parsed.data.body;
  if (parsed.data.quoteQuantity) {
    const { data: listing, error: listingError } = await supabase
      .from("marketplace_listings")
      .select("wholesale_min_quantity")
      .eq("id", parsed.data.listingId)
      .maybeSingle();
    const quantity = Number(parsed.data.quoteQuantity);
    if (listingError || listing?.wholesale_min_quantity === null || listing?.wholesale_min_quantity === undefined || quantity < listing.wholesale_min_quantity) {
      redirect(`${listingPath}?conversacion=cotizacion-invalida`);
    }
    messageBody = `Solicitud de cotización de mayoreo.\nCantidad solicitada: ${quantity} unidades.\n\n${messageBody}`;
  }

  const { data: existing, error: existingError } = await supabase
    .from("conversations")
    .select("id")
    .eq("listing_id", parsed.data.listingId)
    .eq("buyer_id", user.id)
    .maybeSingle();
  if (!existingError && existing) {
    if (parsed.data.quoteQuantity) {
      const { error: sendError } = await supabase.rpc("send_conversation_message", {
        p_conversation_id: existing.id,
        p_body: messageBody,
        p_client_message_id: parsed.data.clientMessageId,
      });
      if (sendError) redirect(`${listingPath}?conversacion=error`);
      revalidatePath("/cuenta/mensajes");
      revalidatePath(`/cuenta/mensajes/${existing.id}`);
    }
    redirect(`/cuenta/mensajes/${existing.id}`);
  }

  const { data, error } = await supabase.rpc("start_listing_conversation", {
    p_listing_id: parsed.data.listingId,
    p_body: messageBody,
    p_client_message_id: parsed.data.clientMessageId,
  });
  if (error?.code === "42501") redirect(`${listingPath}?conversacion=no-disponible`);
  if (error) redirect(`${listingPath}?conversacion=error`);

  const result = data?.[0];
  if (result?.rate_limited) redirect(`${listingPath}?conversacion=limite`);
  if (!result?.conversation_id) redirect(`${listingPath}?conversacion=error`);

  revalidatePath("/cuenta/mensajes");
  revalidatePath(listingPath);
  redirect(`/cuenta/mensajes/${result.conversation_id}`);
}

export async function sendConversationMessageAction(input: unknown): Promise<SendMessageResult> {
  const parsed = conversationMessageSchema.safeParse(input);
  if (!parsed.success) {
    return { status: "error", reason: "invalid", message: "Escribe un mensaje de hasta 2,000 caracteres." };
  }

  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return { status: "error", reason: "unauthorized", message: "Tu sesión venció. Inicia sesión de nuevo." };
  }

  const { data, error } = await supabase.rpc("send_conversation_message", {
    p_conversation_id: parsed.data.conversationId,
    p_body: parsed.data.body,
    p_client_message_id: parsed.data.clientMessageId,
  });
  if (error?.code === "42501") {
    return { status: "error", reason: "unavailable", message: "Ya no es posible enviar mensajes en esta conversación." };
  }
  if (error) {
    return { status: "error", reason: "failed", message: "No se pudo enviar el mensaje. Inténtalo de nuevo." };
  }

  const result = data?.[0];
  if (result?.rate_limited) {
    return { status: "error", reason: "rate_limited", message: "Alcanzaste el límite temporal de mensajes. Espera un minuto para volver a enviar." };
  }
  if (!result?.message_id || !result.sent_at) {
    return { status: "error", reason: "failed", message: "No se pudo confirmar el mensaje. Vuelve a cargar la conversación." };
  }

  revalidatePath("/cuenta/mensajes");
  revalidatePath(`/cuenta/mensajes/${parsed.data.conversationId}`);
  return {
    status: "success",
    message: {
      id: result.message_id,
      senderId: user.id,
      body: parsed.data.body,
      createdAt: result.sent_at,
    },
  };
}

export async function markConversationReadAction(input: unknown): Promise<boolean> {
  const parsed = z.object({ conversationId: conversationIdSchema, messageId: conversationIdSchema }).safeParse(input);
  if (!parsed.success) return false;

  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return false;

  const { data, error } = await supabase.rpc("mark_conversation_read", {
    p_conversation_id: parsed.data.conversationId,
    p_message_id: parsed.data.messageId ?? undefined,
  });
  return !error && data === true;
}

export async function setConversationArchivedAction(formData: FormData): Promise<never> {
  const parsed = parseArchiveConversationFormData(formData);
  if (!parsed.success) redirect("/cuenta/mensajes?actualizacion=error");

  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/iniciar-sesion?next=/cuenta/mensajes");

  const { data, error } = await supabase.rpc("set_conversation_archived", {
    p_conversation_id: parsed.data.conversationId,
    p_archived: parsed.data.archived,
  });
  if (error || !data) redirect("/cuenta/mensajes?actualizacion=error");

  revalidatePath("/cuenta/mensajes");
  revalidatePath(`/cuenta/mensajes/${parsed.data.conversationId}`);
  redirect(`/cuenta/mensajes?actualizacion=${parsed.data.archived ? "archivada" : "restaurada"}`);
}

export async function setConversationBlockedAction(formData: FormData): Promise<never> {
  const parsed = setBlockedSchema.safeParse({
    conversationId: formData.get("conversationId"),
    blocked: formData.get("blocked"),
  });
  if (!parsed.success) redirect("/cuenta/mensajes?bloqueo=error");

  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/iniciar-sesion?next=/cuenta/mensajes");

  const { data, error } = await supabase.rpc("set_conversation_blocked", {
    p_conversation_id: parsed.data.conversationId,
    p_blocked: parsed.data.blocked,
  });
  if (error || !data) redirect(`/cuenta/mensajes/${parsed.data.conversationId}?bloqueo=error`);

  revalidatePath("/cuenta/mensajes");
  revalidatePath(`/cuenta/mensajes/${parsed.data.conversationId}`);
  redirect(`/cuenta/mensajes/${parsed.data.conversationId}?bloqueo=${parsed.data.blocked ? "activo" : "quitado"}`);
}

export async function reportConversationAction(formData: FormData): Promise<never> {
  const parsed = parseConversationReportFormData(formData);
  if (!parsed.success) redirect("/cuenta/mensajes?reporte=invalid");

  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/iniciar-sesion?next=/cuenta/mensajes");

  const { error } = await supabase.rpc("report_conversation_user", {
    p_conversation_id: parsed.data.conversationId,
    p_reason_code: parsed.data.reasonCode,
    p_details: parsed.data.details,
    p_message_id: parsed.data.messageId ?? undefined,
  });
  if (error?.code === "23505") redirect(`/cuenta/mensajes/${parsed.data.conversationId}?reporte=duplicado`);
  if (error?.code === "42501") redirect(`/cuenta/mensajes/${parsed.data.conversationId}?reporte=no-disponible`);
  if (error) redirect(`/cuenta/mensajes/${parsed.data.conversationId}?reporte=error`);

  revalidatePath("/cuenta/mensajes");
  redirect(`/cuenta/mensajes/${parsed.data.conversationId}?reporte=enviado`);
}
