import "server-only";

import sharp from "sharp";
import { MAX_REAL_IDENTITY_FILE_BYTES } from "@/features/verification/real-mode";

const MAX_DIMENSION = 4000;
const MAX_PIXELS = MAX_DIMENSION * MAX_DIMENSION;

export async function sanitizeRealIdentityImage(input: Buffer): Promise<Buffer> {
  if (input.byteLength < 1 || input.byteLength > MAX_REAL_IDENTITY_FILE_BYTES) {
    throw new Error("invalid_file_size");
  }

  let metadata: { format?: string; width?: number; height?: number; pages?: number };
  try {
    metadata = await sharp(input, { failOn: "warning", limitInputPixels: MAX_PIXELS, sequentialRead: true }).metadata();
  } catch {
    throw new Error("invalid_image");
  }

  if (!metadata.format || !["jpeg", "png", "webp"].includes(metadata.format)
    || !metadata.width || !metadata.height
    || metadata.width > MAX_DIMENSION || metadata.height > MAX_DIMENSION
    || (metadata.pages ?? 1) !== 1) {
    throw new Error("invalid_image_format");
  }

  try {
    const { data, info } = await sharp(input, { failOn: "warning", limitInputPixels: MAX_PIXELS, sequentialRead: true })
      .rotate()
      .resize({ width: 2000, height: 2000, fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 82, mozjpeg: true })
      .toBuffer({ resolveWithObject: true });
    if (info.format !== "jpeg" || data.byteLength < 1 || data.byteLength > MAX_REAL_IDENTITY_FILE_BYTES
      || info.width < 1 || info.height < 1 || info.width > 2000 || info.height > 2000) {
      throw new Error("invalid_image_output");
    }
    return data;
  } catch {
    throw new Error("invalid_image");
  }
}
