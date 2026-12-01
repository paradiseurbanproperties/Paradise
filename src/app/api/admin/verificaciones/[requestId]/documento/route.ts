import { z } from "zod";
import { getAdminAal2Context, hasAdminPermission } from "@/features/admin/authorization";
import { isIdentityDemoEnabled, MAX_IDENTITY_FILE_BYTES } from "@/features/verification/demo-file";
import { isRealIdentityVerificationEnabled } from "@/features/verification/real-mode";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function denied(status = 404) {
  return new Response(null, {
    status,
    headers: {
      "Cache-Control": "private, no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ requestId: string }> },
) {
  if (!isIdentityDemoEnabled() && !isRealIdentityVerificationEnabled()) return denied();

  const { requestId } = await params;
  if (!z.string().uuid().safeParse(requestId).success) return denied();

  const context = await getAdminAal2Context();
  if (!context.user || !hasAdminPermission(context, "verification") || !context.isAal2) return denied();

  try {
    const service = createSupabaseServiceClient();
    const { data: access, error: accessError } = await service.rpc("begin_verification_document_access", {
      p_request_id: requestId,
      p_actor_id: context.user.id,
    });
    if (accessError || !access || typeof access !== "object") return denied(503);

    const audit = access as {
      allowed?: boolean;
      attempt_id?: string | null;
      object_path?: string | null;
      reason_code?: string | null;
    };
    if (!audit.allowed || !audit.attempt_id || !audit.object_path) {
      return denied(audit.reason_code === "rate_limited" ? 429 : 404);
    }

    // The object belongs to the applicant, not to the reviewing administrator.
    // The database RPC supplies this path only for a pending request; validate
    // its shape without incorrectly comparing the applicant folder to the actor.
    const expectedPath = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$/i;
    if (!expectedPath.test(audit.object_path)) {
      await service.rpc("finish_verification_document_access", {
        p_attempt_id: audit.attempt_id,
        p_event_type: "failed",
        p_byte_count: 0,
      });
      return denied(503);
    }

    const { data: file, error: downloadError } = await service.storage
      .from("identity-documents")
      .download(audit.object_path);

    if (downloadError || !file) {
      await service.rpc("finish_verification_document_access", {
        p_attempt_id: audit.attempt_id,
        p_event_type: "failed",
        p_byte_count: 0,
      });
      return denied(503);
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    if (bytes.byteLength < 1 || bytes.byteLength > MAX_IDENTITY_FILE_BYTES) {
      await service.rpc("finish_verification_document_access", {
        p_attempt_id: audit.attempt_id,
        p_event_type: "failed",
        p_byte_count: 0,
      });
      return denied(503);
    }

    const { data: auditCompleted, error: auditError } = await service.rpc("finish_verification_document_access", {
      p_attempt_id: audit.attempt_id,
      p_event_type: "served",
      p_byte_count: bytes.byteLength,
    });
    if (auditError) return denied(503);
    if (auditCompleted !== true) return denied(410);

    return new Response(new Uint8Array(bytes), {
      status: 200,
      headers: {
        "Cache-Control": "private, no-store, max-age=0",
        "Content-Length": String(bytes.byteLength),
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "Content-Disposition": 'inline; filename="documento-identidad.jpg"',
        "Content-Type": "image/jpeg",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return denied(503);
  }
}
