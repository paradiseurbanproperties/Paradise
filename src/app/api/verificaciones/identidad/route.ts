import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { IDENTITY_NOTICE_VERSION, isRealIdentityVerificationEnabled, MAX_REAL_IDENTITY_FILE_BYTES, MAX_REAL_IDENTITY_REQUEST_BYTES } from "@/features/verification/real-mode";
import { sanitizeRealIdentityImage } from "@/features/verification/real-image-validation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value && date < new Date();
});
const fieldsSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  dateOfBirth: dateSchema,
  residentialAddress: z.string().trim().min(5).max(300),
  consent: z.literal("yes"),
});

function response(status: number, message: string) {
  return NextResponse.json({ message }, { status, headers: { "Cache-Control": "private, no-store, max-age=0" } });
}

async function readBoundedBody(request: Request): Promise<Buffer> {
  const reader = request.body?.getReader();
  if (!reader) return Buffer.alloc(0);
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_REAL_IDENTITY_REQUEST_BYTES) {
      await reader.cancel();
      throw new Error("request_too_large");
    }
    chunks.push(value);
  }
  const body = Buffer.allocUnsafe(total);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}

export async function POST(request: Request) {
  if (!isRealIdentityVerificationEnabled()) return response(404, "La verificación de identidad no está habilitada.");
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().startsWith("multipart/form-data; boundary=")) return response(400, "Envía el formulario completo.");
  const lengthHeader = request.headers.get("content-length");
  if (lengthHeader) {
    const length = Number(lengthHeader);
    if (!Number.isSafeInteger(length) || length < 0) return response(400, "La solicitud no es válida.");
    if (length > MAX_REAL_IDENTITY_REQUEST_BYTES) return response(413, "El archivo supera el límite permitido de 4 MiB.");
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return response(401, "Inicia sesión para continuar.");
    if (!user.email_confirmed_at) return response(403, "Confirma tu correo antes de solicitar la verificación.");

    let rawBody: Buffer;
    try {
      rawBody = await readBoundedBody(request);
    } catch {
      return response(413, "El archivo supera el límite permitido de 4 MiB.");
    }
    const parseBody = new Uint8Array(new ArrayBuffer(rawBody.byteLength));
    parseBody.set(rawBody);
    let form: FormData;
    try {
      form = await new Request("https://paradise.invalid", {
        method: "POST",
        headers: { "content-type": contentType },
        body: parseBody,
      }).formData();
    } catch {
      return response(400, "No pudimos leer el formulario enviado.");
    }
    const entries = [...form.entries()];
    const files = form.getAll("document");
    if (entries.length !== 5 || entries.some(([key]) => !["fullName", "dateOfBirth", "residentialAddress", "consent", "document"].includes(key))
      || files.length !== 1 || typeof File === "undefined" || !(files[0] instanceof File)) {
      return response(400, "Completa los datos y adjunta una sola imagen.");
    }
    const fields = fieldsSchema.safeParse({
      fullName: form.get("fullName"),
      dateOfBirth: form.get("dateOfBirth"),
      residentialAddress: form.get("residentialAddress"),
      consent: form.get("consent"),
    });
    if (!fields.success) return response(400, "Revisa el nombre, la fecha, el domicilio y la autorización.");

    const file = files[0];
    if (file.size < 1 || file.size > MAX_REAL_IDENTITY_FILE_BYTES) return response(413, "El archivo debe pesar hasta 4 MiB.");
    let jpeg: Buffer;
    try {
      jpeg = await sanitizeRealIdentityImage(Buffer.from(await file.arrayBuffer()));
    } catch {
      return response(400, "Usa una imagen JPG, PNG o WebP válida.");
    }

    const objectPath = `${user.id}/${randomUUID()}.jpg`;
    const service = createSupabaseServiceClient();
    const { error: uploadError } = await service.storage.from("identity-documents").upload(objectPath, jpeg, {
      cacheControl: "0", contentType: "image/jpeg", upsert: false,
    });
    if (uploadError) return response(503, "No se pudo guardar el documento privado.");

    const { error: submitError } = await supabase.rpc("submit_real_identity_verification", {
      p_object_path: objectPath,
      p_byte_size: jpeg.byteLength,
      p_full_name: fields.data.fullName,
      p_date_of_birth: fields.data.dateOfBirth,
      p_residential_address: fields.data.residentialAddress,
      p_consent_version: IDENTITY_NOTICE_VERSION,
    });
    if (submitError) {
      await service.storage.from("identity-documents").remove([objectPath]);
      return response(submitError.code === "55000" ? 409 : submitError.code === "42501" ? 403 : 400,
        submitError.code === "55000" ? "Ya existe una revisión abierta o tu identidad ya fue aprobada." : "No pudimos iniciar la revisión.");
    }
    return response(201, "Tu solicitud se envió de forma privada para revisión.");
  } catch {
    return response(503, "La verificación no está disponible en este momento.");
  }
}
