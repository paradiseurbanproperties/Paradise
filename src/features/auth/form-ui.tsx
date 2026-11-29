"use client";

import Script from "next/script";
import { useEffect, useRef } from "react";
import { useFormStatus } from "react-dom";
import type { AuthActionState } from "@/features/auth/action-state";

declare global {
  interface Window {
    turnstile?: {
      render: (container: HTMLElement, options: {
        sitekey: string;
        language?: string;
        theme?: "auto" | "light" | "dark";
        callback: (token: string) => void;
        "error-callback": () => void;
        "expired-callback": () => void;
      }) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId: string) => void;
    };
  }
}

export function FormFeedback({ state }: { state: AuthActionState }) {
  if (!state.message) return null;
  return (
    <p className={`form-feedback form-feedback--${state.status}`} role={state.status === "error" ? "alert" : "status"}>
      {state.message}
    </p>
  );
}

export function FieldError({ name, state }: { name: string; state: AuthActionState }) {
  const errors = state.fieldErrors?.[name];
  if (!errors?.length) return null;
  return <p className="field-error" id={`${name}-error`}>{errors[0]}</p>;
}

export function SubmitButton({ children, pendingLabel, disabled = false }: { children: string; pendingLabel: string; disabled?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button className="button button--primary button--large auth-submit" disabled={pending || disabled} type="submit">
      {pending ? pendingLabel : children}
    </button>
  );
}

export function CaptchaField({
  siteKey,
  resetSignal,
}: {
  siteKey: string;
  resetSignal: AuthActionState;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string>("");
  const tokenRef = useRef<HTMLInputElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (resetSignal.status === "idle") return;
    if (tokenRef.current) tokenRef.current.value = "";
    if (errorRef.current) errorRef.current.textContent = "";
    if (widgetIdRef.current && window.turnstile) window.turnstile.reset(widgetIdRef.current);
  }, [resetSignal]);

  useEffect(() => () => {
    if (widgetIdRef.current && window.turnstile) window.turnstile.remove(widgetIdRef.current);
  }, []);

  function renderWidget() {
    if (!siteKey || !window.turnstile || !containerRef.current || widgetIdRef.current) return;
    widgetIdRef.current = window.turnstile.render(containerRef.current, {
      sitekey: siteKey,
      language: "es",
      theme: "auto",
      callback: (nextToken) => {
        if (tokenRef.current) tokenRef.current.value = nextToken;
        if (errorRef.current) errorRef.current.textContent = "";
      },
      "error-callback": () => {
        if (tokenRef.current) tokenRef.current.value = "";
        if (errorRef.current) errorRef.current.textContent = "No se pudo cargar la verificación. Actualiza la página e inténtalo de nuevo.";
      },
      "expired-callback": () => {
        if (tokenRef.current) tokenRef.current.value = "";
        if (errorRef.current) errorRef.current.textContent = "La verificación venció. Completa una nueva.";
      },
    });
  }

  return (
    <fieldset className="captcha-field">
      <legend>Verificación antiabuso</legend>
      {siteKey ? (
        <>
          <div aria-label="Verificación Turnstile" ref={containerRef} />
          <Script
            onError={() => {
              if (errorRef.current) errorRef.current.textContent = "No se pudo cargar la verificación. Revisa tu conexión e inténtalo de nuevo.";
            }}
            onReady={renderWidget}
            src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
            strategy="afterInteractive"
          />
          <p className="field-hint">Completa el control antes de continuar.</p>
        </>
      ) : (
        <p className="field-error" role="alert">La verificación antiabuso aún no está configurada en este entorno.</p>
      )}
      <p aria-live="polite" className="field-error" ref={errorRef} />
      <input name="captchaToken" ref={tokenRef} type="hidden" />
    </fieldset>
  );
}
