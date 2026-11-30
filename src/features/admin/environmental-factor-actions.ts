"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getAdminAal2Context } from "@/features/admin/authorization";
import {
  environmentalFactorFormSchema,
  environmentalFactorReviewFormSchema,
  environmentalFactorReviewResultSchema,
  environmentalFactorSubmitResultSchema,
} from "@/features/sustainability/environmental-factor-schema";

const route = "/admin/sostenibilidad";

export async function submitEnvironmentalFactorAction(formData: FormData): Promise<never> {
  const parsed = environmentalFactorFormSchema.safeParse({
    categoryId: formData.get("categoryId"),
    indicatorCode: formData.get("indicatorCode"),
    factorValue: formData.get("factorValue"),
    uncertaintyPercent: formData.get("uncertaintyPercent"),
    uncertaintyBasis: formData.get("uncertaintyBasis"),
    sourceTitle: formData.get("sourceTitle"),
    sourceUrl: formData.get("sourceUrl"),
    methodology: formData.get("methodology"),
    scopeDescription: formData.get("scopeDescription"),
    validFrom: formData.get("validFrom"),
    validTo: formData.get("validTo"),
    clientRequestId: formData.get("clientRequestId"),
  });
  if (!parsed.success) redirect(`${route}?factor=invalid`);

  const context = await getAdminAal2Context();
  if (!context.user || !context.isAdmin) redirect(`/iniciar-sesion?next=${route}`);
  if (!context.isAal2) redirect("/cuenta/seguridad?mfa=required");

  const { data, error } = await context.supabase.rpc("admin_submit_environmental_factor", {
    p_category_id: parsed.data.categoryId,
    p_indicator_code: parsed.data.indicatorCode,
    p_factor_value: parsed.data.factorValue,
    p_unit: parsed.data.unit,
    p_uncertainty_percent: parsed.data.uncertaintyPercent,
    p_uncertainty_basis: parsed.data.uncertaintyBasis,
    p_source_title: parsed.data.sourceTitle,
    p_source_url: parsed.data.sourceUrl,
    p_methodology: parsed.data.methodology,
    p_scope_description: parsed.data.scopeDescription,
    p_valid_from: parsed.data.validFrom,
    // The SQL function accepts NULL; generated RPC args model date parameters as non-null strings.
    p_valid_to: parsed.data.validTo as unknown as string,
    p_client_request_id: parsed.data.clientRequestId,
  });
  if (error?.code === "42501") redirect(`${route}?factor=forbidden`);
  if (error?.code === "22023" || error?.code === "23503") redirect(`${route}?factor=invalid`);

  const result = environmentalFactorSubmitResultSchema.safeParse(data);
  if (error || !result.success) redirect(`${route}?factor=error`);

  revalidatePath(route);
  redirect(`${route}?factor=submitted`);
}

export async function reviewEnvironmentalFactorAction(formData: FormData): Promise<never> {
  const parsed = environmentalFactorReviewFormSchema.safeParse({
    factorId: formData.get("factorId"),
    decision: formData.get("decision"),
    reasonCode: formData.get("reasonCode"),
    clientRequestId: formData.get("clientRequestId"),
  });
  if (!parsed.success) redirect(`${route}?review=invalid`);

  const context = await getAdminAal2Context();
  if (!context.user || !context.isAdmin) redirect(`/iniciar-sesion?next=${route}`);
  if (!context.isAal2) redirect("/cuenta/seguridad?mfa=required");

  const { data, error } = await context.supabase.rpc("admin_review_environmental_factor", {
    p_factor_id: parsed.data.factorId,
    p_decision: parsed.data.decision,
    p_reason_code: parsed.data.reasonCode,
    p_client_request_id: parsed.data.clientRequestId,
  });
  if (error?.code === "42501") redirect(`${route}?review=forbidden`);
  if (error?.code === "22023") redirect(`${route}?review=invalid`);
  if (error?.code === "55000") redirect(`${route}?review=conflict`);
  if (error?.code === "P0002") redirect(`${route}?review=missing`);

  const result = environmentalFactorReviewResultSchema.safeParse(data);
  if (error || !result.success) redirect(`${route}?review=error`);

  revalidatePath(route);
  redirect(`${route}?review=${result.data.status}`);
}
