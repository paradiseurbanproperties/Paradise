"use client";

import Link from "next/link";
import { useActionState } from "react";
import { registerAction } from "@/features/auth/actions";
import { initialAuthActionState } from "@/features/auth/action-state";
import { CaptchaField, FieldError, FormFeedback, SubmitButton } from "@/features/auth/form-ui";

export function RegisterForm({ siteKey }: { siteKey: string }) {
  const [state, formAction] = useActionState(registerAction, initialAuthActionState);

  return (
    <section aria-labelledby="auth-title" className="auth-card">
      <p className="eyebrow">Empieza con tu cuenta</p>
      <h1 id="auth-title">Únete a Paradise.</h1>
      <p className="auth-card__intro">Crea una cuenta para preparar tu perfil. Las operaciones comerciales requieren además confirmar el correo y aprobar la verificación de identidad.</p>
      <form action={formAction} className="auth-form">
        <label className="form-field" htmlFor="displayName">
          <span>Nombre visible</span>
          <input autoComplete="name" id="displayName" maxLength={80} name="displayName" required />
          <FieldError name="displayName" state={state} />
        </label>
        <label className="form-field" htmlFor="username">
          <span>Nombre de usuario</span>
          <input autoComplete="username" id="username" maxLength={30} name="username" pattern="[A-Za-z0-9_]{3,30}" required />
          <span className="field-hint">De 3 a 30 letras, números o guiones bajos.</span>
          <FieldError name="username" state={state} />
        </label>
        <label className="form-field" htmlFor="email">
          <span>Correo electrónico</span>
          <input autoComplete="email" id="email" name="email" required type="email" />
          <FieldError name="email" state={state} />
        </label>
        <label className="form-field" htmlFor="password">
          <span>Contraseña</span>
          <input autoComplete="new-password" id="password" maxLength={128} minLength={12} name="password" required type="password" />
          <span className="field-hint">Mínimo 12 caracteres, con mayúscula, minúscula, número y símbolo.</span>
          <FieldError name="password" state={state} />
        </label>
        <label className="form-field" htmlFor="passwordConfirmation">
          <span>Confirma tu contraseña</span>
          <input autoComplete="new-password" id="passwordConfirmation" maxLength={128} minLength={12} name="passwordConfirmation" required type="password" />
          <FieldError name="passwordConfirmation" state={state} />
        </label>
        <label className="consent-field" htmlFor="termsAccepted">
          <input id="termsAccepted" name="termsAccepted" required type="checkbox" />
          <span>He leído y acepto los <Link href="/terminos">términos de uso</Link> y el <Link href="/privacidad">aviso de privacidad</Link>.</span>
        </label>
        <FieldError name="termsAccepted" state={state} />
        <CaptchaField resetSignal={state} siteKey={siteKey} />
        <FieldError name="captchaToken" state={state} />
        <FormFeedback state={state} />
        <SubmitButton pendingLabel="Creando cuenta…">Crear cuenta</SubmitButton>
      </form>
      <p className="auth-card__footer">¿No recibiste el correo? <Link href="/reenviar-confirmacion">Pide otro enlace</Link>.</p>
      <p className="auth-card__footer">¿Ya tienes cuenta? <Link href="/iniciar-sesion">Inicia sesión</Link></p>
    </section>
  );
}
