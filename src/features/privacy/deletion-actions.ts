"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { completeAccountClosure } from "./account-closure-service";
import { accountClosureBeginSchema, deletionRequestSchema } from "./deletion-schema";

async function changeDeletionRequest(operation: "request" | "cancel") {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/iniciar-sesion?next=/cuenta/seguridad");

  const name = operation === "request" ? "request_account_deletion" : "cancel_account_deletion_request";
  const { data, error } = await supabase.rpc(name);
  const parsed = error || data === null ? null : deletionRequestSchema.safeParse(data);
  if (!parsed?.success) redirect("/cuenta/seguridad?eliminacion=error");

  revalidatePath("/cuenta/seguridad");
  redirect(`/cuenta/seguridad?eliminacion=${operation === "request" ? "solicitada" : "cancelada"}`);
}

export async function requestAccountDeletionAction() {
  await changeDeletionRequest("request");
}

export async function cancelAccountDeletionAction() {
  await changeDeletionRequest("cancel");
}

export async function completeAccountClosureAction(formData: FormData) {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/iniciar-sesion?next=/cuenta/seguridad");
  const confirmation = formData.get("confirmation");
  if (confirmation !== "CERRAR") redirect("/cuenta/seguridad?eliminacion=confirmacion-invalida");

  const { data, error } = await supabase.rpc("begin_my_account_closure", { p_confirmation: "CERRAR" });
  const parsed = error ? null : accountClosureBeginSchema.safeParse(data);
  if (!parsed?.success || parsed.data.userId !== user.id) {
    redirect("/cuenta/seguridad?eliminacion=error");
  }

  const result = await completeAccountClosure(parsed.data.requestId, parsed.data.userId, parsed.data.userId);
  if (!result.success) {
    revalidatePath("/admin/eliminaciones");
    redirect("/cuenta/seguridad?eliminacion=en-proceso");
  }

  await supabase.auth.signOut({ scope: "global" });
  revalidatePath("/");
  redirect("/?cuenta=cerrada");
}
