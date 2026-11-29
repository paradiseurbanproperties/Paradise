import { createHash } from "node:crypto";
import sharp from "sharp";

export const MAX_IDENTITY_FILE_BYTES = 4 * 1024 * 1024;
export const MAX_MULTIPART_BODY_BYTES = MAX_IDENTITY_FILE_BYTES + 16 * 1024;
export const DEMO_FIXTURE_SHA256 = "7dc82e6ad098eb5d37ec6ffd2f75502d47d770284447ac636d37554b146cfde9";

export async function sanitizeFictitiousIdentityFixture(input: Buffer): Promise<Buffer> {
  if (input.byteLength < 1 || input.byteLength > MAX_IDENTITY_FILE_BYTES) {
    throw new Error("invalid_file_size");
  }

  const checksum = createHash("sha256").update(input).digest("hex");
  if (checksum !== DEMO_FIXTURE_SHA256) throw new Error("fixture_not_allowed");

  let format: string | undefined;
  let width: number | undefined;
  let height: number | undefined;
  try {
    const metadata = await sharp(input, {
      failOn: "warning",
      limitInputPixels: 1_000_000,
      sequentialRead: true,
    }).metadata();
    format = metadata.format;
    width = metadata.width;
    height = metadata.height;
  } catch {
    throw new Error("invalid_image");
  }

  if (format !== "png" || width !== 960 || height !== 600) {
    throw new Error("invalid_image_format");
  }

  try {
    const { data, info } = await sharp(input, {
      failOn: "warning",
      limitInputPixels: 1_000_000,
      sequentialRead: true,
    })
      .rotate()
      .jpeg({ quality: 84, mozjpeg: true })
      .toBuffer({ resolveWithObject: true });

    if (info.format !== "jpeg" || data.byteLength > MAX_IDENTITY_FILE_BYTES) {
      throw new Error("invalid_output");
    }
    return data;
  } catch {
    throw new Error("invalid_image");
  }
}
