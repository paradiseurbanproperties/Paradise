import sharp from "sharp";
import { MAX_LISTING_IMAGE_INPUT_BYTES, MAX_LISTING_IMAGE_OUTPUT_BYTES } from "@/features/listings/image-constants";
const MAX_LISTING_IMAGE_DIMENSION = 4000;
const MAX_LISTING_IMAGE_PIXELS = MAX_LISTING_IMAGE_DIMENSION * MAX_LISTING_IMAGE_DIMENSION;

export type SanitizedListingImage = {
  bytes: Buffer;
  width: number;
  height: number;
};

export async function sanitizeListingImage(input: Buffer): Promise<SanitizedListingImage> {
  if (input.byteLength < 1 || input.byteLength > MAX_LISTING_IMAGE_INPUT_BYTES) {
    throw new Error("invalid_file_size");
  }

  let format: string | undefined;
  let width: number | undefined;
  let height: number | undefined;
  let pages: number | undefined;
  try {
    const metadata = await sharp(input, {
      failOn: "warning",
      limitInputPixels: MAX_LISTING_IMAGE_PIXELS,
      sequentialRead: true,
    }).metadata();
    format = metadata.format;
    width = metadata.width;
    height = metadata.height;
    pages = metadata.pages;
  } catch {
    throw new Error("invalid_image");
  }

  const supportedFormats = new Set(["jpeg", "png", "webp"]);
  if (
    !format
    || !supportedFormats.has(format)
    || !width
    || !height
    || width > MAX_LISTING_IMAGE_DIMENSION
    || height > MAX_LISTING_IMAGE_DIMENSION
    || (pages ?? 1) !== 1
  ) {
    throw new Error("invalid_image_format");
  }

  try {
    const { data, info } = await sharp(input, {
      failOn: "warning",
      limitInputPixels: MAX_LISTING_IMAGE_PIXELS,
      sequentialRead: true,
    })
      .rotate()
      .resize({
        width: 2000,
        height: 2000,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 82, effort: 4 })
      .toBuffer({ resolveWithObject: true });

    if (
      info.format !== "webp"
      || data.byteLength < 1
      || data.byteLength > MAX_LISTING_IMAGE_OUTPUT_BYTES
      || info.width < 1
      || info.height < 1
      || info.width > 2000
      || info.height > 2000
    ) {
      throw new Error("invalid_image_output");
    }

    return { bytes: data, width: info.width, height: info.height };
  } catch {
    throw new Error("invalid_image");
  }
}
