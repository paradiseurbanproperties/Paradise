"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getAdminAal2Context, hasAdminPermission } from "@/features/admin/authorization";
import { isIdentityDemoEnabled } from "@/features/verification/demo-file";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

const reviewSchema = z.object({
  requestId: z.string().uuid(),
  decision: z.enum(["approved", "rejected", "resubmission_required"]),
  reasonCode: z.enum(["demo_fixture_reviewed", "image_unreadable", "missing_information", "inconsistent_demo", "other"]),
});

export async function reviewIdentityVerificationAction(formData: FormData): Promise<void> {
  if (!isIdentityDemoEnabled()) redirect("/");
  const parsed = reviewSchema.safeParse({
    requestId: formData.get("requestId"),
    decision: formData.get("decision"),
    reasonCode: formData.get("reasonCode"),
  });
  if (!parsed.success) redirect("/admin/verificaciones?review=invalid");

  const context = await getAdminAal2Context();
  if (!context.user) redirect("/iniciar-sesion?next=/admin/verificaciones");
  if (!hasAdminPermission(context, "verification")) redirect("/");
  if (!context.isAal2) redirect("/cuenta/seguridad?mfa=required");

  const { error } = await context.supabase.rpc("review_identity_verification", {
    p_request_id: parsed.data.requestId,
    p_decision: parsed.data.decision,
    p_reason_code: parsed.data.reasonCode,
  });
  if (error) redirect("/admin/verificaciones?review=failed");

  let purgePending = false;
  try {
    const service = createSupabaseServiceClient();
    const { data: document, error: documentError } = await service
      .from("verification_documents")
      .select("id, object_path")
      .eq("request_id", parsed.data.requestId)
      .maybeSingle();
    if (documentError) {
      purgePending = true;
    } else if (document) {
      const { error: storageError } = await service.storage
        .from("identity-documents")
        .remove([document.object_path]);
      if (storageError) {
        purgePending = true;
      } else {
        const { data: purged, error: purgeError } = await service.rpc(
          "finish_verification_document_purge",
          { p_document_id: document.id },
        );
        purgePending = Boolean(purgeError || purged !== true);
      }
    }
  } catch {
    purgePending = true;
  }

  revalidatePath("/admin/verificaciones");
  revalidatePath("/cuenta/verificacion");
  redirect(`/admin/verificaciones?review=saved${purgePending ? "&purge=pending" : ""}`);
}
