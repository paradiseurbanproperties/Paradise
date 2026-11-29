import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { isIdentityDemoEnabled, MAX_MULTIPART_BODY_BYTES, MAX_IDENTITY_FILE_BYTES, sanitizeFictitiousIdentityFixture } from "@/features/verification/demo-file";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function response(status: number, message: string) {
  return NextResponse.json({ message }, {
    status,
    headers: { "Cache-Control": "private, no-store, max-age=0" },
  });
}

export async function POST(request: Request) {
  if (!isIdentityDemoEnabled()) return response(404, "La verificación de demostración no está habilitada.");

  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_MULTIPART_BODY_BYTES) {
    return response(413, "El archivo supera el límite permitido.");
  }

  let supabase;
  try {
    supabase = await createSupabaseServerClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return response(401, "Inicia sesión para continuar.");
    if (!user.email_confirmed_at) return response(403, "Confirma tu correo antes de enviar la demostración.");

    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return response(400, "No pudimos leer el archivo enviado.");
    }

    const files = formData.getAll("document");
    if (files.length !== 1 || !(files[0] instanceof File) || [...formData.entries()].length !== 1) {
      return response(400, "Selecciona un solo archivo de demostración.");
    }

    const file = files[0];
    if (file.size < 1 || file.size > MAX_IDENTITY_FILE_BYTES) {
      return response(413, "El archivo supera el límite permitido.");
    }

    const input = Buffer.from(await file.arrayBuffer());
    let processed: Buffer;
    try {
      processed = await sanitizeFictitiousIdentityFixture(input);
    } catch {
      return response(400, "Solo se acepta la imagen ficticia descargable en esta página.");
    }

    const objectPath = `${user.id}/${randomUUID()}.jpg`;
    const service = createSupabaseServiceClient();
    const { error: uploadError } = await service.storage
      .from("identity-documents")
      .upload(objectPath, processed, {
        cacheControl: "0",
        contentType: "image/jpeg",
        upsert: false,
      });

    if (uploadError) return response(503, "No se pudo guardar el archivo de demostración.");

    const { error: submitError } = await supabase.rpc("submit_identity_verification", {
      p_object_path: objectPath,
      p_byte_size: processed.byteLength,
    });

    if (submitError) {
      await service.storage.from("identity-documents").remove([objectPath]);
      return response(
        submitError.code === "55000" ? 409 : submitError.code === "42501" ? 403 : 400,
        submitError.code === "55000"
          ? "Ya existe una solicitud abierta o no puedes iniciar otra todavía."
          : "No pudimos iniciar la revisión. Inténtalo más tarde.",
      );
    }

    return response(201, "La solicitud ficticia se envió para revisión local.");
  } catch {
    return response(503, "La verificación local no está disponible en este momento.");
  }
}
