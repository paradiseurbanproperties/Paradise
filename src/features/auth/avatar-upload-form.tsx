"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export function AvatarUploadForm({ avatarUrl, displayName }: { avatarUrl: string | null; displayName: string }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const file = inputRef.current?.files?.[0];
    if (!file) {
      setError(true);
      setFeedback("Elige una foto para continuar.");
      return;
    }
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError(true);
      setFeedback("Elige una imagen JPG, PNG o WebP.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError(true);
      setFeedback("La foto debe pesar 2 MB o menos.");
      return;
    }

    setPending(true);
    setFeedback("");
    setError(false);
    let uploadedPath: string | null = null;
    try {
      const supabase = createSupabaseBrowserClient();
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) throw new Error("Tu sesión venció. Inicia sesión y vuelve a intentarlo.");

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("avatar_path")
        .eq("id", user.id)
        .maybeSingle();
      if (profileError || !profile) throw new Error("No se pudo cargar tu perfil. Actualiza la página e inténtalo de nuevo.");

      const extension = file.type === "image/jpeg" ? "jpg" : file.type === "image/png" ? "png" : "webp";
      const newPath = `${user.id}/${crypto.randomUUID()}.${extension}`;
      uploadedPath = newPath;
      const { error: uploadError } = await supabase.storage.from("avatars").upload(newPath, file, {
        cacheControl: "3600",
        contentType: file.type,
        upsert: false,
      });
      if (uploadError) throw new Error("No se pudo subir la foto. Revisa tu conexión e inténtalo de nuevo.");

      const { data: updated, error: updateError } = await supabase
        .from("profiles")
        .update({ avatar_path: newPath })
        .eq("id", user.id)
        .select("id")
        .maybeSingle();
      if (updateError || !updated) throw new Error("No se pudo guardar la foto. Inténtalo de nuevo.");

      const previousPath = profile.avatar_path;
      uploadedPath = null;
      if (previousPath && previousPath !== newPath && previousPath.startsWith(`${user.id}/`)) {
        try {
          await supabase.storage.from("avatars").remove([previousPath]);
        } catch {
          // A failed cleanup must not undo a successfully saved avatar.
        }
      }

      setFeedback("Foto de perfil guardada.");
      if (inputRef.current) inputRef.current.value = "";
      router.refresh();
    } catch (cause) {
      if (uploadedPath) {
        try {
          await createSupabaseBrowserClient().storage.from("avatars").remove([uploadedPath]);
        } catch {
          // Keep the original upload error visible if cleanup is temporarily unavailable.
        }
      }
      setError(true);
      setFeedback(cause instanceof Error ? cause.message : "No se pudo guardar la foto. Inténtalo de nuevo.");
    } finally {
      setPending(false);
    }
  }

  return (
    <section aria-labelledby="avatar-title" className="avatar-settings">
      <div className="avatar-settings__preview">
        {avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- Public avatar is a user-provided Storage image.
          <img alt="" height="72" src={avatarUrl} width="72" />
        ) : <span aria-hidden="true">{displayName.trim().slice(0, 1).toLocaleUpperCase("es-MX") || "P"}</span>}
      </div>
      <div className="avatar-settings__content">
        <h2 id="avatar-title">Foto de perfil</h2>
        <p>Se muestra en tu perfil público y junto a tus artículos. JPG, PNG o WebP, hasta 2 MB.</p>
        <form className="avatar-settings__form" onSubmit={handleSubmit}>
          <label className="form-field" htmlFor="profile-avatar-file">
            <span className="sr-only">Elegir foto de perfil</span>
            <input accept="image/jpeg,image/png,image/webp" disabled={pending} id="profile-avatar-file" name="avatar" ref={inputRef} type="file" />
          </label>
          <button className="button button--secondary button--small" disabled={pending} type="submit">
            {pending ? "Guardando…" : avatarUrl ? "Cambiar foto" : "Subir foto"}
          </button>
        </form>
        {feedback ? <p className={error ? "field-error" : "form-feedback form-feedback--success"} role={error ? "alert" : "status"}>{feedback}</p> : null}
      </div>
    </section>
  );
}
