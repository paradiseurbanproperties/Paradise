"use client";

import Link from "next/link";
import { useActionState } from "react";
import { resendConfirmationAction } from "@/features/auth/actions";
import { initialAuthActionState } from "@/features/auth/action-state";
import { CaptchaField, FieldError, FormFeedback, SubmitButton } from "@/features/auth/form-ui";

export function ResendConfirmationForm({ siteKey }: { siteKey: string }) {
  const [state, formAction] = useActionState(resendConfirmationAction, initialAuthActionState);

  return (
    <section aria-labelledby="auth-title" className="auth-card">
      <p className="eyebrow">Confirma tu cuenta</p>
      <h1 id="auth-title">Pide otro enlace.</h1>
      <p className="auth-card__intro">Si no llegó el mensaje de registro, revisa spam y solicita uno nuevo.</p>
      <form action={formAction} className="auth-form">
        <label className="form-field" htmlFor="email">
          <span>Correo electrónico</span>
          <input autoComplete="email" id="email" name="email" required type="email" />
          <FieldError name="email" state={state} />
        </label>
        <CaptchaField resetSignal={state} siteKey={siteKey} />
        <FieldError name="captchaToken" state={state} />
        <FormFeedback state={state} />
        <SubmitButton pendingLabel="Solicitando…">Reenviar enlace</SubmitButton>
      </form>
      <p className="auth-card__footer"><Link href="/iniciar-sesion">Volver al inicio de sesión</Link></p>
    </section>
  );
}
