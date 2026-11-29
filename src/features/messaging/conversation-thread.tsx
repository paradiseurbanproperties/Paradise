"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { markConversationReadAction, sendConversationMessageAction } from "@/features/messaging/actions";
import type { ConversationMessage } from "@/features/messaging/repository";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type ConversationThreadProps = {
  canSend: boolean;
  conversationId: string;
  currentUserId: string;
  initialMessages: ConversationMessage[];
};

const messageDate = new Intl.DateTimeFormat("es-MX", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/Mexico_City",
});

type RealtimeMessage = ConversationMessage;

function mergeMessages(current: RealtimeMessage[], incoming: RealtimeMessage[]) {
  const unique = new Map(current.map((message) => [message.id, message]));
  for (const message of incoming) unique.set(message.id, message);
  return [...unique.values()]
    .sort((left, right) => left.createdAt.localeCompare(right.createdAt) || left.id.localeCompare(right.id))
}

function isRealtimeMessage(value: unknown): value is {
  id: string;
  sender_id: string;
  body: string;
  created_at: string;
  conversation_id: string;
} {
  if (!value || typeof value !== "object") return false;
  const message = value as Record<string, unknown>;
  return typeof message.id === "string"
    && typeof message.sender_id === "string"
    && typeof message.body === "string"
    && typeof message.created_at === "string"
    && typeof message.conversation_id === "string";
}

export function ConversationThread({ canSend, conversationId, currentUserId, initialMessages }: ConversationThreadProps) {
  const [messages, setMessages] = useState(initialMessages);
  const [body, setBody] = useState("");
  const [pending, setPending] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [hasOlder, setHasOlder] = useState(initialMessages.length === 100);
  const [feedback, setFeedback] = useState("");
  const [feedbackKind, setFeedbackKind] = useState<"success" | "error">("success");
  const [realtimeState, setRealtimeState] = useState<"connecting" | "connected" | "reconnecting">("connecting");
  const clientMessageId = useRef("");
  const bottomRef = useRef<HTMLLIElement>(null);

  const latestMessageId = messages.at(-1)?.id;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [latestMessageId]);

  const markRead = useCallback(async (messageId: string) => {
    if (typeof document === "undefined" || document.visibilityState !== "visible" || !document.hasFocus()) return;
    await markConversationReadAction({ conversationId, messageId });
  }, [conversationId]);

  useEffect(() => {
    let mounted = true;
    const supabase = createSupabaseBrowserClient();
    const syncLatestMessages = async () => {
      const { data, error } = await supabase
        .from("messages")
        .select("id, sender_id, body, created_at, conversation_id")
        .eq("conversation_id", conversationId)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(100);
      if (!mounted || error || !data) return;

      const latest = [...data].reverse().map((message) => ({
        id: message.id,
        senderId: message.sender_id,
        body: message.body,
        createdAt: message.created_at,
      }));
      setMessages((current) => mergeMessages(current, latest));
      const mostRecent = latest.at(-1);
      if (mostRecent?.senderId !== currentUserId && mostRecent) void markRead(mostRecent.id);
    };

    const channel = supabase
      .channel(`conversation:${conversationId}`, { config: { private: true } })
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `conversation_id=eq.${conversationId}` },
        (payload) => {
          if (!isRealtimeMessage(payload.new) || payload.new.conversation_id !== conversationId) return;
          const incoming = {
            id: payload.new.id,
            senderId: payload.new.sender_id,
            body: payload.new.body,
            createdAt: payload.new.created_at,
          };
          setMessages((current) => mergeMessages(current, [incoming]));
          if (incoming.senderId !== currentUserId) void markRead(incoming.id);
        },
      )
      .subscribe((status) => {
        if (!mounted) return;
        if (status === "SUBSCRIBED") {
          setRealtimeState("connected");
          void syncLatestMessages();
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
          setRealtimeState("reconnecting");
        }
      });

    const { data: authListener } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        mounted = false;
        setRealtimeState("reconnecting");
        void supabase.removeChannel(channel);
      }
    });

    return () => {
      mounted = false;
      authListener.subscription.unsubscribe();
      void supabase.removeChannel(channel);
    };
  }, [conversationId, currentUserId, markRead]);

  async function submitMessage(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSend || pending || !body.trim()) return;

    const submittedBody = body.trim();
    if (!clientMessageId.current) clientMessageId.current = crypto.randomUUID();
    setPending(true);
    setFeedback("");
    setFeedbackKind("error");
    try {
      const result = await sendConversationMessageAction({
        conversationId,
        body: submittedBody,
        clientMessageId: clientMessageId.current,
      });
      if (result.status === "error") {
        setFeedback(result.message);
        return;
      }
      setMessages((current) => mergeMessages(current, [result.message]));
      setBody("");
      clientMessageId.current = crypto.randomUUID();
      setFeedbackKind("success");
      setFeedback("Mensaje enviado.");
    } catch {
      setFeedback("No se pudo confirmar el envío. Actualiza la conversación antes de volver a intentar.");
    } finally {
      setPending(false);
    }
  }

  async function loadOlderMessages() {
    const oldest = messages.at(0);
    if (!oldest || loadingOlder || !hasOlder) return;

    setLoadingOlder(true);
    setFeedback("");
    setFeedbackKind("error");
    const { data, error } = await createSupabaseBrowserClient()
      .from("messages")
      .select("id, sender_id, body, created_at")
      .eq("conversation_id", conversationId)
      .or(`created_at.lt.${oldest.createdAt},and(created_at.eq.${oldest.createdAt},id.lt.${oldest.id})`)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(100);

    if (error || !data) {
      setFeedback("No se pudo cargar el historial anterior.");
      setLoadingOlder(false);
      return;
    }

    const olderMessages = [...data].reverse().map((message) => ({
      id: message.id,
      senderId: message.sender_id,
      body: message.body,
      createdAt: message.created_at,
    }));
    setMessages((current) => mergeMessages(current, olderMessages));
    setHasOlder(data.length === 100);
    setLoadingOlder(false);
  }

  return (
    <section aria-label="Mensajes de la conversación" className="conversation-thread">
      <p aria-live="polite" className="conversation-realtime-status" role="status">
        {realtimeState === "connected" ? "Actualización en tiempo real conectada." : realtimeState === "connecting" ? "Conectando conversación…" : "La conexión en tiempo real se interrumpió. Intentaremos recuperarla; puedes actualizar el historial."}
      </p>
      {hasOlder ? (
        <button className="button button--secondary button--small conversation-load-older" disabled={loadingOlder} onClick={() => void loadOlderMessages()} type="button">
          {loadingOlder ? "Cargando historial…" : "Cargar mensajes anteriores"}
        </button>
      ) : null}
      <ol aria-label="Historial de mensajes" className="conversation-message-list" role="log" aria-live="polite" aria-relevant="additions text">
        {messages.map((message) => {
          const isOwn = message.senderId === currentUserId;
          return (
            <li className={isOwn ? "conversation-message conversation-message--own" : "conversation-message"} key={message.id}>
              <span className="conversation-message__sender">{isOwn ? "Tú" : "Participante"}</span>
              <p>{message.body}</p>
              <time dateTime={message.createdAt}>{messageDate.format(new Date(message.createdAt))}</time>
            </li>
          );
        })}
        <li aria-hidden="true" className="conversation-message-list__bottom" ref={bottomRef} />
      </ol>
      {feedback ? <p aria-live="polite" className={feedbackKind === "error" ? "field-error" : "form-feedback form-feedback--success"} role={feedbackKind === "error" ? "alert" : "status"}>{feedback}</p> : null}

      {canSend ? (
        <form className="conversation-composer" onSubmit={submitMessage}>
          <label className="form-field" htmlFor="conversation-message-body">
            <span>Tu mensaje</span>
            <textarea
              autoComplete="off"
              id="conversation-message-body"
              maxLength={2000}
              minLength={1}
              onChange={(event) => setBody(event.currentTarget.value)}
              placeholder="Escribe un mensaje claro y respetuoso."
              required
              rows={3}
              value={body}
            />
          </label>
          <div className="conversation-composer__footer">
            <span className="field-hint">{body.length}/2,000</span>
            <button className="button button--primary" disabled={pending || !body.trim()} type="submit">
              {pending ? "Enviando…" : "Enviar mensaje"}
            </button>
          </div>
        </form>
      ) : (
        <p className="privacy-notice">El envío está deshabilitado mientras esta cuenta no cumpla los requisitos de mensajería o mantenga un bloqueo.</p>
      )}
    </section>
  );
}
