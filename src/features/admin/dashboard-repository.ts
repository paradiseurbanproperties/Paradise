import "server-only";

import { getAdminAal2Context } from "@/features/admin/authorization";
import { adminDashboardConversionSchema, adminDashboardRpcSchema } from "@/features/admin/dashboard-schema";

export async function getAdminDashboardSummary(periodDays: number) {
  const context = await getAdminAal2Context();
  if (!context.user || !context.isAdmin || !context.isAal2) {
    return { authorized: false as const, error: false as const, summary: null };
  }

  const { data, error } = await context.supabase.rpc("admin_dashboard_summary", {
    p_days: periodDays,
  });
  if (error) return { authorized: true as const, error: true as const, summary: null };

  const parsed = adminDashboardRpcSchema.safeParse(data);
  if (!parsed.success) return { authorized: true as const, error: true as const, summary: null };
  const dashboard = adminDashboardRpcSchema.omit({ conversionRateAvailable: true }).strip().parse(parsed.data);
  const { data: conversionData, error: conversionError } = await context.supabase.rpc("admin_listing_conversion_summary", {
    p_days: periodDays,
  });
  const conversion = conversionError ? null : adminDashboardConversionSchema.safeParse(conversionData);
  return {
    authorized: true as const,
    error: false as const,
    summary: {
      ...dashboard,
      conversion: conversion?.success
        ? {
            available: true,
            viewRequests: conversion.data.viewRequests,
            completedInternal: conversion.data.completedInternal,
            rateBasisPoints: conversion.data.rateBasisPoints,
          }
        : { available: false, viewRequests: "0", completedInternal: "0", rateBasisPoints: null },
    },
  };
}
