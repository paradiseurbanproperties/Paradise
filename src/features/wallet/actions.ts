"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getAdminAal2Context } from "@/features/admin/authorization";
import {
  parseRequestWalletTransferFormData,
  parseWalletTransferActionFormData,
} from "@/features/wallet/schemas";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function requestSellerWalletTransferAction(formData: FormData): Promise<never> {
  const parsed = parseRequestWalletTransferFormData(formData);
  if (!parsed.success) redirect("/cuenta/cartera?resultado=invalido");

  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/iniciar-sesion?next=/cuenta/cartera");

  const { error } = await supabase.rpc("request_seller_wallet_transfer", {
    p_amount_mxn_minor: parsed.data.amountMxn,
    p_client_request_id: parsed.data.clientRequestId,
  });
  if (error?.code === "42501") redirect("/cuenta/verificacion?cartera=verificacion");
  if (error?.code === "55000") redirect("/cuenta/cartera?resultado=saldo-insuficiente");
  if (error) redirect("/cuenta/cartera?resultado=error");

  revalidatePath("/cuenta/cartera");
  redirect("/cuenta/cartera?resultado=solicitud");
}

export async function cancelMySellerWalletTransferAction(formData: FormData): Promise<never> {
  const parsed = parseWalletTransferActionFormData(formData);
  if (!parsed.success) redirect("/cuenta/cartera?resultado=invalido");

  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/iniciar-sesion?next=/cuenta/cartera");

  const { error } = await supabase.rpc("cancel_my_seller_wallet_transfer", {
    p_transfer_request_id: parsed.data.transferRequestId,
  });
  if (error?.code === "42501") redirect("/cuenta/cartera?resultado=no-disponible");
  if (error) redirect("/cuenta/cartera?resultado=error");

  revalidatePath("/cuenta/cartera");
  redirect("/cuenta/cartera?resultado=cancelada");
}

export async function rejectSellerWalletTransferAction(formData: FormData): Promise<never> {
  const parsed = parseWalletTransferActionFormData(formData);
  if (!parsed.success) redirect("/admin/cartera?resultado=invalido");

  const context = await getAdminAal2Context();
  if (!context.user) redirect("/iniciar-sesion?next=/admin/cartera");
  if (!context.isAal2) redirect("/cuenta/seguridad?mfa=required");
  if (!context.isAdmin) redirect("/");

  const { error } = await context.supabase.rpc("admin_reject_seller_wallet_transfer", {
    p_transfer_request_id: parsed.data.transferRequestId,
  });
  if (error?.code === "42501") redirect("/admin/cartera?resultado=no-disponible");
  if (error) redirect("/admin/cartera?resultado=error");

  revalidatePath("/admin/cartera");
  revalidatePath("/cuenta/cartera");
  redirect("/admin/cartera?resultado=cancelada");
}
