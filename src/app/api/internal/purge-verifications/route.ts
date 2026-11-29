import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function hasValidCronSecret(request: Request) {
  const expected = process.env.CRON_SECRET;
  const authorization = request.headers.get("authorization");
  if (!expected || !authorization?.startsWith("Bearer ")) return false;
  const provided = Buffer.from(authorization.slice("Bearer ".length));
  const configured = Buffer.from(expected);
  return provided.byteLength === configured.byteLength && timingSafeEqual(provided, configured);
}

export async function GET(request: Request) {
  if (!hasValidCronSecret(request)) {
    return NextResponse.json({ message: "No autorizado." }, { status: 401, headers: { "Cache-Control": "no-store" } });
  }

  try {
    const service = createSupabaseServiceClient();
    const { data: expired, error: listError } = await service.rpc("list_expired_verification_documents");
    if (listError) throw listError;

    let removed = 0;
    let failed = 0;
    for (const document of expired ?? []) {
      if (!/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.jpg$/.test(document.object_path)) {
        failed += 1;
        continue;
      }
      const { error: storageError } = await service.storage
        .from("identity-documents")
        .remove([document.object_path]);
      if (storageError) {
        failed += 1;
        continue;
      }

      const { data: purgeComplete, error: purgeError } = await service.rpc("finish_verification_document_purge", {
        p_document_id: document.document_id,
      });
      if (purgeError || purgeComplete !== true) {
        failed += 1;
        continue;
      }
      removed += 1;
    }

    const { error: retentionError } = await service.rpc("purge_old_verification_metadata");
    if (retentionError) throw retentionError;

    return NextResponse.json({ removed, failed }, {
      headers: { "Cache-Control": "private, no-store, max-age=0" },
    });
  } catch {
    return NextResponse.json({ message: "La limpieza de retención no está disponible." }, {
      status: 503,
      headers: { "Cache-Control": "private, no-store, max-age=0" },
    });
  }
}
