"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getAdminAal2Context, hasAdminPermission } from "@/features/admin/authorization";
import { listingReportResolutionCodes, parseListingReportFormData } from "@/features/listings/report-schemas";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function createListingReportAction(formData: FormData): Promise<never> {
  const parsed = parseListingReportFormData(formData);
  if (!parsed.success) redirect("/cuenta/reportes?report=invalid");

  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) redirect(`/iniciar-sesion?next=/publicaciones/${parsed.data.listingId}/denunciar`);

  const { error } = await supabase.rpc("submit_listing_report", {
    p_listing_id: parsed.data.listingId,
    p_reason_code: parsed.data.reasonCode,
    p_details: parsed.data.details,
  });

  if (error?.code === "23505") redirect("/cuenta/reportes?report=duplicate");
  if (error?.code === "42501") redirect("/cuenta/reportes?report=unavailable");
  if (error) redirect("/cuenta/reportes?report=error");

  revalidatePath("/cuenta/reportes");
  redirect("/cuenta/reportes?report=submitted");
}

const reviewReportInputSchema = z.object({
  reportId: z.string().uuid(),
  resolutionCode: z.enum(listingReportResolutionCodes),
});

export async function reviewListingReportAction(formData: FormData): Promise<never> {
  const parsed = reviewReportInputSchema.safeParse({
    reportId: formData.get("reportId"),
    resolutionCode: formData.get("resolutionCode"),
  });
  if (!parsed.success) redirect("/admin/reportes?review=invalid");

  const context = await getAdminAal2Context();
  if (!context.user) redirect("/iniciar-sesion?next=/admin/reportes");
  if (!hasAdminPermission(context, "moderation")) redirect("/");
  if (!context.isAal2) redirect("/cuenta/seguridad?mfa=required");

  const { error } = await context.supabase.rpc("review_listing_report", {
    p_report_id: parsed.data.reportId,
    p_resolution_code: parsed.data.resolutionCode,
  });
  if (error?.code === "22023") redirect("/admin/reportes?review=stale");
  if (error) redirect("/admin/reportes?review=error");

  revalidatePath("/admin/reportes");
  revalidatePath("/admin/publicaciones");
  revalidatePath("/cuenta/reportes");
  redirect("/admin/reportes?review=saved");
}
