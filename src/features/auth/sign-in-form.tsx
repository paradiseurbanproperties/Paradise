"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signInAction } from "@/features/auth/actions";
import { initialAuthActionState } from "@/features/auth/action-state";
import { CaptchaField, FieldError, FormFeedback, SubmitButton } from "@/features/auth/form-ui";

export function SignInForm({ next, siteKey }: { next: string; siteKey: string }) {
  const [state, formAction] = useActionState(signInAction, initialAuthActionState);

  return (
    <section aria-labelledby="auth-title" className="auth-card">
      <p className="eyebrow">Qué bueno verte</p>
      <h1 id="auth-title">Inicia sesión.</h1>
      <form action={formAction} className="auth-form">
        <input name="next" type="hidden" value={next} />
        <label className="form-field" htmlFor="email">
          <span>Correo electrónico</span>
          <input autoComplete="email" id="email" name="email" required type="email" />
          <FieldError name="email" state={state} />
        </label>
        <label className="form-field" htmlFor="password">
          <span>Contraseña</span>
          <input autoComplete="current-password" id="password" name="password" required type="password" />
          <FieldError name="password" state={state} />
        </label>
        <div className="auth-inline-link"><Link href="/recuperar">Olvidé mi contraseña</Link></div>
        <CaptchaField resetSignal={state} siteKey={siteKey} />
        <FieldError name="captchaToken" state={state} />
        <FormFeedback state={state} />
        <SubmitButton pendingLabel="Verificando…">Iniciar sesión</SubmitButton>
      </form>
      <p className="auth-card__footer">¿Primera vez aquí? <Link href="/registro">Crea tu cuenta</Link></p>
    </section>
  );
}
