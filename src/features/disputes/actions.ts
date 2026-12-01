"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { openDisputeSchema } from "./schema";

export async function openTransactionDisputeAction(formData: FormData): Promise<never> {
  const parsed = openDisputeSchema.safeParse({
    transactionId: formData.get("transactionId"),
    reasonCode: formData.get("reasonCode"),
    details: formData.get("details"),
  });
  if (!parsed.success) redirect("/cuenta/disputas?resultado=invalido");

  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/iniciar-sesion?next=/cuenta/disputas");

  const { data, error } = await supabase.rpc("open_transaction_dispute", {
    p_transaction_id: parsed.data.transactionId,
    p_reason_code: parsed.data.reasonCode,
    p_details: parsed.data.details,
  });
  if (error?.code === "42501") redirect("/cuenta/disputas?resultado=no-disponible");
  if (error?.code === "22023") redirect("/cuenta/disputas?resultado=invalido");
  if (error || !data || typeof data !== "object" || !("disputeId" in data)) {
    redirect("/cuenta/disputas?resultado=error");
  }
  revalidatePath("/cuenta/operaciones");
  revalidatePath("/cuenta/mensajes");
  revalidatePath("/cuenta/disputas");
  redirect("/cuenta/disputas?resultado=registrado");
}
