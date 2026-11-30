"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getAdminAal2Context, hasAdminPermission } from "@/features/admin/authorization";
import { parseReviewModeration, parseReviewReport, parseReviewResponse, parseReviewSubmission } from "@/features/reviews/schemas";
import { createSupabaseServerClient } from "@/lib/supabase/server";

function resultObject(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

export async function submitTransactionReviewAction(formData: FormData): Promise<never> {
  const parsed = parseReviewSubmission(formData);
  if (!parsed.success) redirect("/cuenta/mensajes?resena=invalida");

  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect(`/iniciar-sesion?next=${encodeURIComponent(`/cuenta/mensajes/${parsed.data.conversationId}`)}`);

  const { data, error } = await supabase.rpc("submit_transaction_review", {
    p_transaction_id: parsed.data.transactionId,
    p_rating: parsed.data.rating,
    p_comment: parsed.data.comment,
  });
  const result = resultObject(data);
  const destination = `/cuenta/mensajes/${parsed.data.conversationId}`;
  if (error?.code === "23505") redirect(`${destination}?resena=duplicada`);
  if (error?.code === "55000") redirect(`${destination}?resena=ventana-cerrada`);
  if (error?.code === "42501") redirect(`${destination}?resena=no-disponible`);
  if (error || !result || typeof result.subject_username !== "string") redirect(`${destination}?resena=error`);

  revalidatePath(destination);
  revalidatePath(`/perfil/${result.subject_username}`);
  redirect(`${destination}?resena=guardada`);
}

export async function respondToTransactionReviewAction(formData: FormData): Promise<never> {
  const parsed = parseReviewResponse(formData);
  if (!parsed.success) redirect("/cuenta/perfil?resena=respuesta-invalida");
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/iniciar-sesion");

  const { data, error } = await supabase.rpc("respond_to_transaction_review", {
    p_review_id: parsed.data.reviewId,
    p_response: parsed.data.response,
  });
  const result = resultObject(data);
  if (error?.code === "55000") redirect(`/perfil/${parsed.data.username}?resena=respuesta-cerrada`);
  if (error?.code === "42501") redirect(`/perfil/${parsed.data.username}?resena=no-disponible`);
  if (error || !result) redirect(`/perfil/${parsed.data.username}?resena=error`);
  revalidatePath(`/perfil/${parsed.data.username}`);
  redirect(`/perfil/${parsed.data.username}?resena=respuesta-guardada`);
}

export async function reportTransactionReviewAction(formData: FormData): Promise<never> {
  const parsed = parseReviewReport(formData);
  if (!parsed.success) redirect("/perfil?resena=reporte-invalido");
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect(`/iniciar-sesion?next=${encodeURIComponent(`/perfil/${parsed.data.username}`)}`);

  const { error } = await supabase.rpc("report_transaction_review", {
    p_review_id: parsed.data.reviewId,
    p_reason_code: parsed.data.reasonCode,
    p_details: parsed.data.details,
  });
  if (error?.code === "23505") redirect(`/perfil/${parsed.data.username}?resena=reporte-duplicado`);
  if (error?.code === "55000") redirect(`/perfil/${parsed.data.username}?resena=reporte-limite`);
  if (error?.code === "42501") redirect(`/perfil/${parsed.data.username}?resena=no-disponible`);
  if (error) redirect(`/perfil/${parsed.data.username}?resena=error`);
  revalidatePath("/admin/resenas");
  redirect(`/perfil/${parsed.data.username}?resena=reporte-enviado`);
}

export async function moderateTransactionReviewAction(formData: FormData): Promise<never> {
  const parsed = parseReviewModeration(formData);
  if (!parsed.success) redirect("/admin/resenas?review=invalid");
  const context = await getAdminAal2Context();
  if (!context.user) redirect("/iniciar-sesion?next=/admin/resenas");
  if (!hasAdminPermission(context, "moderation")) redirect("/");
  if (!context.isAal2) redirect("/cuenta/seguridad?mfa=required");

  const { data, error } = await context.supabase.rpc("moderate_transaction_review_report", {
    p_report_id: parsed.data.reportId,
    p_resolution_code: parsed.data.resolutionCode,
  });
  const result = resultObject(data);
  if (error?.code === "22023") redirect("/admin/resenas?review=stale");
  if (error?.code === "42501") redirect("/admin/resenas?review=unavailable");
  if (error || !result) redirect("/admin/resenas?review=error");
  revalidatePath("/admin/resenas");
  if (typeof result.subject_username === "string") revalidatePath(`/perfil/${result.subject_username}`);
  redirect("/admin/resenas?review=saved");
}
