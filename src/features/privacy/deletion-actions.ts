"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { deletionRequestSchema } from "./deletion-schema";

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
