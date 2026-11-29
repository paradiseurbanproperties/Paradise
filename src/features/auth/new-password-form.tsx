"use client";

import { useActionState } from "react";
import { setNewPasswordAction } from "@/features/auth/actions";
import { initialAuthActionState } from "@/features/auth/action-state";
import { FieldError, FormFeedback, SubmitButton } from "@/features/auth/form-ui";

export function NewPasswordForm() {
  const [state, formAction] = useActionState(setNewPasswordAction, initialAuthActionState);

  return (
    <section aria-labelledby="auth-title" className="auth-card">
      <p className="eyebrow">Un nuevo comienzo</p>
      <h1 id="auth-title">Crea una contraseña nueva.</h1>
      <form action={formAction} className="auth-form">
        <label className="form-field" htmlFor="password">
          <span>Nueva contraseña</span>
          <input autoComplete="new-password" id="password" maxLength={128} minLength={12} name="password" required type="password" />
          <span className="field-hint">Mínimo 12 caracteres, con mayúscula, minúscula, número y símbolo.</span>
          <FieldError name="password" state={state} />
        </label>
        <label className="form-field" htmlFor="passwordConfirmation">
          <span>Confirma la contraseña</span>
          <input autoComplete="new-password" id="passwordConfirmation" maxLength={128} minLength={12} name="passwordConfirmation" required type="password" />
          <FieldError name="passwordConfirmation" state={state} />
        </label>
        <FormFeedback state={state} />
        <SubmitButton pendingLabel="Actualizando…">Guardar contraseña</SubmitButton>
      </form>
    </section>
  );
}
