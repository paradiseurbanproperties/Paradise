"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import type { AuthActionState } from "@/features/auth/action-state";
import { createAuthRedirectUrl } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSafeInternalPath } from "@/lib/security/safe-internal-path";
import { PRIVACY_VERSION, TERMS_VERSION } from "@/features/auth/legal-versions";
import {
  newPasswordSchema,
  profileUpdateSchema,
  recoverySchema,
  registrationSchema,
  signInSchema,
} from "@/features/auth/schemas";

function getValues(formData: FormData, keys: string[]) {
  return Object.fromEntries(keys.map((key) => [key, formData.get(key)]));
}

function invalidFields(error: { flatten: () => { fieldErrors: Record<string, string[] | undefined> } }): AuthActionState {
  const fieldErrors = Object.fromEntries(
    Object.entries(error.flatten().fieldErrors).filter((entry): entry is [string, string[]] => Boolean(entry[1]?.length)),
  );
  return { status: "error", message: "Revisa los campos marcados.", fieldErrors };
}

function captchaFailure(code: string | undefined): AuthActionState | null {
  return code?.toLowerCase().includes("captcha")
    ? { status: "error", message: "No se pudo validar la verificación antiabuso. Vuelve a completarla." }
    : null;
}

export async function registerAction(_previousState: AuthActionState, formData: FormData): Promise<AuthActionState> {
  const parsed = registrationSchema.safeParse(getValues(formData, [
    "displayName", "username", "email", "password", "passwordConfirmation", "termsAccepted", "captchaToken",
  ]));
  if (!parsed.success) return invalidFields(parsed.error);

  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
      options: {
        captchaToken: parsed.data.captchaToken,
        emailRedirectTo: createAuthRedirectUrl("/auth/callback?next=/cuenta"),
        data: {
          display_name: parsed.data.displayName,
          username: parsed.data.username,
          terms_version: TERMS_VERSION,
          privacy_version: PRIVACY_VERSION,
        },
      },
    });
    if (error) return captchaFailure(error.code) ?? {
      status: "error",
      message: "No pudimos completar el registro. Revisa los datos e inténtalo otra vez.",
    };
  } catch {
    return { status: "error", message: "El registro no está disponible en este momento." };
  }

  return {
    status: "success",
    message: "Si el correo y el nombre de usuario pueden registrarse, recibirás un mensaje para confirmar la cuenta.",
  };
}

export async function signInAction(_previousState: AuthActionState, formData: FormData): Promise<AuthActionState> {
  const parsed = signInSchema.safeParse(getValues(formData, ["email", "password", "captchaToken", "next"]));
  if (!parsed.success) return invalidFields(parsed.error);

  let destination = "/cuenta";
  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.signInWithPassword({
      email: parsed.data.email,
      password: parsed.data.password,
      options: { captchaToken: parsed.data.captchaToken },
    });
    if (error) return captchaFailure(error.code) ?? {
      status: "error",
      message: "No se pudo iniciar sesión. Revisa tus datos e inténtalo de nuevo.",
    };
    const safeDestination = getSafeInternalPath(parsed.data.next);
    const { data: assurance, error: assuranceError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    destination = !assuranceError
      && assurance.currentLevel === "aal1"
      && assurance.nextLevel === "aal2"
      ? `/iniciar-sesion/mfa?next=${encodeURIComponent(safeDestination)}`
      : safeDestination;
  } catch {
    return { status: "error", message: "El inicio de sesión no está disponible en este momento." };
  }

  redirect(destination);
}

export async function signOutAction(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/");
}

export async function requestPasswordResetAction(
  _previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const parsed = recoverySchema.safeParse(getValues(formData, ["email", "captchaToken"]));
  if (!parsed.success) return invalidFields(parsed.error);

  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
      captchaToken: parsed.data.captchaToken,
      redirectTo: createAuthRedirectUrl("/auth/callback?next=/nueva-contrasena"),
    });
    const captchaError = captchaFailure(error?.code);
    if (captchaError) return captchaError;
  } catch {
    // Keep account existence private and the response shape consistent.
  }

  return {
    status: "success",
    message: "Si existe una cuenta con ese correo, recibirás instrucciones para recuperar el acceso.",
  };
}

export async function setNewPasswordAction(
  _previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const parsed = newPasswordSchema.safeParse(getValues(formData, ["password", "passwordConfirmation"]));
  if (!parsed.success) return invalidFields(parsed.error);

  try {
    const supabase = await createSupabaseServerClient();
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) return { status: "error", message: "Solicita un nuevo enlace de recuperación." };
    const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
    if (error) return { status: "error", message: "No pudimos actualizar la contraseña. Solicita un enlace nuevo." };
  } catch {
    return { status: "error", message: "No pudimos actualizar la contraseña en este momento." };
  }

  redirect("/cuenta?password=updated");
}

export async function updateProfileAction(
  _previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const parsed = profileUpdateSchema.safeParse(getValues(formData, ["username", "displayName", "bio", "municipality"]));
  if (!parsed.success) return invalidFields(parsed.error);

  let userId: string | null = null;
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error: claimsError } = await supabase.auth.getClaims();
    userId = !claimsError && typeof data?.claims.sub === "string" ? data.claims.sub : null;
    if (!userId) return { status: "error", message: "Tu sesión venció. Inicia sesión y vuelve a intentarlo." };

    const { error } = await supabase
      .from("profiles")
      .update({
        username: parsed.data.username,
        display_name: parsed.data.displayName,
        bio: parsed.data.bio,
        municipality: parsed.data.municipality || null,
      })
      .eq("id", userId);
    if (error) return {
      status: "error",
      message: error.code === "23505"
        ? "Ese nombre de usuario ya está ocupado."
        : "No pudimos guardar el perfil. Revisa los datos e inténtalo otra vez.",
    };
  } catch {
    return { status: "error", message: "No pudimos guardar el perfil en este momento." };
  }

  if (!userId) redirect("/iniciar-sesion?next=/cuenta/perfil");

  return { status: "success", message: "Tu perfil se guardó." };
}

export async function saveProfileAvatarAction(path: string): Promise<{ status: "success" | "error"; message: string }> {
  const supabase = await createSupabaseServerClient();
  const { data, error: claimsError } = await supabase.auth.getClaims();
  const userId = typeof data?.claims.sub === "string" ? data.claims.sub : null;
  if (claimsError || !userId) return { status: "error", message: "Tu sesión venció. Inicia sesión y vuelve a intentarlo." };

  const uuidPattern = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
  if (!new RegExp(`^${userId}/${uuidPattern}\\.(?:jpg|jpeg|png|webp)$`, "i").test(path)) {
    return { status: "error", message: "No pudimos guardar esa foto. Selecciona una imagen válida y vuelve a intentar." };
  }

  const { data: previous } = await supabase.from("profiles").select("avatar_path").eq("id", userId).maybeSingle();
  const { data: updated, error } = await supabase
    .from("profiles")
    .update({ avatar_path: path })
    .eq("id", userId)
    .select("id")
    .maybeSingle();
  if (error || !updated) return { status: "error", message: "No pudimos guardar tu foto. Inténtalo de nuevo." };

  if (previous?.avatar_path && previous.avatar_path !== path && previous.avatar_path.startsWith(`${userId}/`)) {
    await supabase.storage.from("avatars").remove([previous.avatar_path]);
  }

  revalidatePath("/", "layout");
  revalidatePath("/cuenta");
  revalidatePath("/cuenta/perfil");
  revalidatePath("/perfil/[username]", "page");
  revalidatePath("/publicaciones", "page");
  return { status: "success", message: "Foto de perfil guardada." };
}
