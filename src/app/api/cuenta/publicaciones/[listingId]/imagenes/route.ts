import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  MAX_LISTING_IMAGE_INPUT_BYTES,
  MAX_LISTING_IMAGE_OUTPUT_BYTES,
  MAX_LISTING_IMAGE_REQUEST_BYTES,
  HARD_MAX_LISTING_IMAGES,
} from "@/features/listings/image-constants";
import { readListingImageLimit } from "@/features/listings/image-settings-repository";
import { sanitizeListingImage } from "@/features/listings/image-validation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { isTrustedOrigin } from "@/lib/security/is-trusted-origin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ listingId: string }> };
type EditableContext = {
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>;
  userId: string;
};

const uuidSchema = z.string().uuid();
const altTextSchema = z.string().trim().max(250);
const imageOrderSchema = z.object({
  imageIds: z.array(uuidSchema).max(HARD_MAX_LISTING_IMAGES),
}).refine(({ imageIds }) => new Set(imageIds).size === imageIds.length, "duplicate_image_ids");
const imageIdSchema = z.object({ imageId: uuidSchema });
const maxControlBodyBytes = 16 * 1024;

function response(status: number, message: string, extra?: Record<string, unknown>) {
  return NextResponse.json({ message, ...extra }, {
    status,
    headers: { "Cache-Control": "private, no-store, max-age=0" },
  });
}

async function readLimitedBody(request: Request, maximumBytes: number): Promise<Buffer> {
  const reader = request.body?.getReader();
  if (!reader) return Buffer.alloc(0);

  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalBytes += value.byteLength;
    if (totalBytes > maximumBytes) {
      await reader.cancel();
      throw new Error("request_too_large");
    }
    chunks.push(value);
  }

  const body = Buffer.allocUnsafe(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}

async function getEditableListing(listingId: string) {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { response: response(401, "Inicia sesión para administrar las fotos.") } as const;

  const { data: listing, error } = await supabase
    .from("listings")
    .select("id, seller_id, status")
    .eq("id", listingId)
    .eq("seller_id", user.id)
    .maybeSingle();

  if (error) return { response: response(503, "No se pudo consultar la publicación.") } as const;
  if (!listing) return { response: response(404, "La publicación no está disponible.") } as const;
  if (!["draft", "paused", "rejected"].includes(listing.status)) {
    return { response: response(409, "Las fotos solo se pueden cambiar cuando la publicación es editable.") } as const;
  }

  return { data: { supabase, userId: user.id } satisfies EditableContext } as const;
}

function requireTrustedOrigin(request: Request) {
  return isTrustedOrigin(request) ? null : response(403, "La solicitud no proviene de este sitio.");
}

async function readJsonBody(request: Request, maximumBytes: number) {
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return { response: response(400, "La solicitud no es válida.") } as const;
  }

  const lengthHeader = request.headers.get("content-length");
  if (lengthHeader !== null) {
    const declaredLength = Number(lengthHeader);
    if (!Number.isSafeInteger(declaredLength) || declaredLength < 0) {
      return { response: response(400, "La solicitud no es válida.") } as const;
    }
    if (declaredLength > maximumBytes) {
      return { response: response(413, "La solicitud supera el límite permitido.") } as const;
    }
  }

  try {
    const bytes = await readLimitedBody(request, maximumBytes);
    return { value: JSON.parse(bytes.toString("utf8")) as unknown } as const;
  } catch (error) {
    return { response: response(error instanceof Error && error.message === "request_too_large" ? 413 : 400, "La solicitud no es válida.") } as const;
  }
}

export async function POST(request: Request, context: RouteContext) {
  const originError = requireTrustedOrigin(request);
  if (originError) return originError;

  const { listingId: rawListingId } = await context.params;
  const parsedListingId = uuidSchema.safeParse(rawListingId);
  if (!parsedListingId.success) return response(400, "La publicación no es válida.");

  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().startsWith("multipart/form-data; boundary=")) {
    return response(400, "Envía una imagen en formato multipart.");
  }

  const lengthHeader = request.headers.get("content-length");
  if (lengthHeader !== null) {
    const declaredLength = Number(lengthHeader);
    if (!Number.isSafeInteger(declaredLength) || declaredLength < 0) {
      return response(400, "La solicitud no es válida.");
    }
    if (declaredLength > MAX_LISTING_IMAGE_REQUEST_BYTES) {
      return response(413, "El archivo supera el límite permitido.");
    }
  }

  const editable = await getEditableListing(parsedListingId.data);
  if ("response" in editable) return editable.response;

  let rawBody: Buffer;
  try {
    rawBody = await readLimitedBody(request, MAX_LISTING_IMAGE_REQUEST_BYTES);
  } catch {
    return response(413, "El archivo supera el límite permitido.");
  }

  let formData: FormData;
  try {
    const parseBody = new Uint8Array(new ArrayBuffer(rawBody.byteLength));
    parseBody.set(rawBody);
    const parseRequest = new Request("http://localhost", {
      method: "POST",
      headers: { "content-type": contentType },
      body: parseBody,
    });
    formData = await parseRequest.formData();
  } catch {
    return response(400, "No pudimos leer el archivo enviado.");
  }

  const entries = [...formData.entries()];
  const files = formData.getAll("image");
  const altText = altTextSchema.safeParse(formData.get("altText"));
  if (
    entries.length !== 2
    || entries.some(([key]) => !["image", "altText"].includes(key))
    || files.length !== 1
    || typeof File === "undefined"
    || !(files[0] instanceof File)
    || !altText.success
  ) {
    return response(400, "Selecciona una imagen y agrega un texto alternativo válido.");
  }

  const file = files[0];
  if (file.size < 1 || file.size > MAX_LISTING_IMAGE_INPUT_BYTES) {
    return response(413, "La imagen debe pesar hasta 4 MiB.");
  }

  const { supabase, userId } = editable.data;
  const imageLimit = await readListingImageLimit(supabase);
  if (imageLimit === null) return response(503, "No se pudo consultar el límite de fotos.");

  const { data: currentImages, error: imageQueryError } = await supabase
    .from("listing_images")
    .select("position")
    .eq("listing_id", parsedListingId.data);
  if (imageQueryError || !currentImages) return response(503, "No se pudieron consultar las fotos.");
  if (currentImages.length >= imageLimit) return response(409, `Esta publicación alcanzó el límite configurado de ${imageLimit} fotos.`);

  const usedPositions = new Set(currentImages.map((image) => image.position));
  const nextPosition = Array.from({ length: imageLimit }, (_, position) => position)
    .find((position) => !usedPositions.has(position));
  if (nextPosition === undefined) return response(409, `Esta publicación alcanzó el límite configurado de ${imageLimit} fotos.`);

  let sanitized: Awaited<ReturnType<typeof sanitizeListingImage>>;
  try {
    sanitized = await sanitizeListingImage(Buffer.from(await file.arrayBuffer()));
  } catch {
    return response(400, "Usa una fotografía JPEG, PNG o WebP válida de hasta 4,000 × 4,000 px.");
  }

  const imageId = randomUUID();
  const storagePath = `${userId}/${parsedListingId.data}/${imageId}.webp`;
  const service = createSupabaseServiceClient();
  const { error: uploadError } = await service.storage
    .from("listing-images")
    .upload(storagePath, sanitized.bytes, {
      cacheControl: "60",
      contentType: "image/webp",
      upsert: false,
    });
  if (uploadError) return response(503, "No se pudo guardar la foto.");

  const { data: position, error: registerError } = await service.rpc("register_listing_image", {
    p_seller_id: userId,
    p_listing_id: parsedListingId.data,
    p_image_id: imageId,
    p_storage_path: storagePath,
    p_alt_text: altText.data,
    p_byte_size: sanitized.bytes.byteLength,
    p_width: sanitized.width,
    p_height: sanitized.height,
  });

  if (registerError || position === null) {
    await service.storage.from("listing-images").remove([storagePath]);
    if (registerError?.code === "23514") return response(409, "La publicación alcanzó el límite configurado de fotografías.");
    if (registerError?.code === "42501") return response(409, "La publicación dejó de ser editable.");
    return response(503, "No se pudo registrar la foto de forma segura.");
  }

  revalidatePath(`/cuenta/publicaciones/${parsedListingId.data}/editar`);
  return response(201, "Foto añadida.", {
    image: { id: imageId, altText: altText.data, position, width: sanitized.width, height: sanitized.height },
  });
}

export async function PATCH(request: Request, context: RouteContext) {
  const originError = requireTrustedOrigin(request);
  if (originError) return originError;

  const { listingId: rawListingId } = await context.params;
  const parsedListingId = uuidSchema.safeParse(rawListingId);
  if (!parsedListingId.success) return response(400, "La publicación no es válida.");

  const body = await readJsonBody(request, maxControlBodyBytes);
  if ("response" in body) return body.response;
  const parsedOrder = imageOrderSchema.safeParse(body.value);
  if (!parsedOrder.success) return response(400, "El orden de fotos no es válido.");

  const editable = await getEditableListing(parsedListingId.data);
  if ("response" in editable) return editable.response;

  const { data: existingImages, error: imageError } = await editable.data.supabase
    .from("listing_images")
    .select("id")
    .eq("listing_id", parsedListingId.data);
  if (imageError || !existingImages) return response(503, "No se pudieron consultar las fotos.");

  const expectedIds = new Set(existingImages.map((image) => image.id));
  const submittedIds = new Set(parsedOrder.data.imageIds);
  if (expectedIds.size !== submittedIds.size || [...expectedIds].some((id) => !submittedIds.has(id))) {
    return response(400, "El orden debe incluir todas las fotos de esta publicación.");
  }

  const service = createSupabaseServiceClient();
  const { error } = await service.rpc("reorder_listing_images", {
    p_seller_id: editable.data.userId,
    p_listing_id: parsedListingId.data,
    p_image_ids: parsedOrder.data.imageIds,
  });
  if (error) {
    if (error.code === "42501") return response(409, "La publicación dejó de ser editable.");
    if (error.code === "22023") return response(400, "El orden debe incluir todas las fotos de esta publicación.");
    return response(503, "No se pudo guardar el orden.");
  }

  revalidatePath(`/cuenta/publicaciones/${parsedListingId.data}/editar`);
  return response(200, "Orden actualizado.");
}

export async function DELETE(request: Request, context: RouteContext) {
  const originError = requireTrustedOrigin(request);
  if (originError) return originError;

  const { listingId: rawListingId } = await context.params;
  const parsedListingId = uuidSchema.safeParse(rawListingId);
  if (!parsedListingId.success) return response(400, "La publicación no es válida.");

  const body = await readJsonBody(request, maxControlBodyBytes);
  if ("response" in body) return body.response;
  const parsedImageId = imageIdSchema.safeParse(body.value);
  if (!parsedImageId.success) return response(400, "La foto no es válida.");

  const editable = await getEditableListing(parsedListingId.data);
  if ("response" in editable) return editable.response;

  const { data: image, error: imageError } = await editable.data.supabase
    .from("listing_images")
    .select("id, listing_id, storage_path, alt_text, position, byte_size, width, height")
    .eq("id", parsedImageId.data.imageId)
    .eq("listing_id", parsedListingId.data)
    .maybeSingle();
  if (imageError) return response(503, "No se pudo consultar la foto.");
  if (!image) return response(404, "La foto no está disponible.");

  const service = createSupabaseServiceClient();
  const { data: storedObject, error: downloadError } = await service.storage
    .from("listing-images")
    .download(image.storage_path);
  if (downloadError || !storedObject) return response(503, "No se pudo preparar la eliminación de forma segura.");
  const backupBytes = Buffer.from(await storedObject.arrayBuffer());
  if (backupBytes.byteLength !== image.byte_size || backupBytes.byteLength > MAX_LISTING_IMAGE_OUTPUT_BYTES) {
    return response(503, "La foto requiere revisión antes de eliminarse.");
  }

  const { error: storageError } = await service.storage.from("listing-images").remove([image.storage_path]);
  if (storageError) return response(503, "No se pudo eliminar la foto.");

  const { data: removedPath, error: metadataError } = await service.rpc("delete_listing_image_metadata", {
    p_seller_id: editable.data.userId,
    p_listing_id: parsedListingId.data,
    p_image_id: image.id,
  });

  if (metadataError || removedPath !== image.storage_path) {
    const { error: restoreError } = await service.storage.from("listing-images").upload(image.storage_path, backupBytes, {
      cacheControl: "60",
      contentType: "image/webp",
      upsert: true,
    });
    if (restoreError) return response(503, "No se pudo completar la eliminación ni restaurar la foto.");
    return response(409, "La publicación dejó de ser editable; la foto se restauró.");
  }

  revalidatePath(`/cuenta/publicaciones/${parsedListingId.data}/editar`);
  return response(200, "Foto eliminada.");
}
