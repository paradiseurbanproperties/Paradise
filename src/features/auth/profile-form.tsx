"use client";

import { useActionState } from "react";
import { updateProfileAction } from "@/features/auth/actions";
import { AvatarUploadForm } from "@/features/auth/avatar-upload-form";
import { initialAuthActionState } from "@/features/auth/action-state";
import { FieldError, FormFeedback, SubmitButton } from "@/features/auth/form-ui";
import type { PublicProfile } from "@/features/auth/dal";

export function ProfileForm({ profile, avatarUrl }: { profile: PublicProfile; avatarUrl: string | null }) {
  const [state, formAction] = useActionState(updateProfileAction, initialAuthActionState);

  return (
    <div className="profile-form">
      <AvatarUploadForm avatarUrl={avatarUrl} displayName={profile.display_name} />
      <form action={formAction} className="auth-form">
      <label className="form-field" htmlFor="username">
        <span>Nombre de usuario público</span>
        <input autoComplete="username" defaultValue={profile.username} id="username" maxLength={30} name="username" pattern="[A-Za-z0-9_]{3,30}" required />
        <FieldError name="username" state={state} />
      </label>
      <label className="form-field" htmlFor="displayName">
        <span>Nombre visible</span>
        <input autoComplete="name" defaultValue={profile.display_name} id="displayName" maxLength={80} name="displayName" required />
        <FieldError name="displayName" state={state} />
      </label>
      <label className="form-field" htmlFor="bio">
        <span>Biografía</span>
        <textarea defaultValue={profile.bio} id="bio" maxLength={500} name="bio" rows={5} />
        <FieldError name="bio" state={state} />
      </label>
      <label className="form-field" htmlFor="municipality">
        <span>Municipio o zona aproximada</span>
        <input autoComplete="address-level2" defaultValue={profile.municipality ?? ""} id="municipality" maxLength={120} name="municipality" />
        <span className="field-hint">No incluyas una dirección exacta. Este dato se muestra en tu perfil público.</span>
        <FieldError name="municipality" state={state} />
      </label>
      <FormFeedback state={state} />
      <SubmitButton pendingLabel="Guardando…">Guardar perfil</SubmitButton>
      </form>
    </div>
  );
}
