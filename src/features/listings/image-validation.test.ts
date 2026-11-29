import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { MAX_LISTING_IMAGE_INPUT_BYTES } from "@/features/listings/image-constants";
import { sanitizeListingImage } from "@/features/listings/image-validation";

async function makePng(width = 64, height = 48) {
  return sharp({
    create: {
      width,
      height,
      channels: 3,
      background: { r: 58, g: 110, b: 74 },
    },
  }).png().toBuffer();
}

describe("sanitización de imágenes de publicaciones", () => {
  it("detecta por contenido y reescribe PNG como WebP acotado", async () => {
    const output = await sanitizeListingImage(await makePng());
    const metadata = await sharp(output.bytes).metadata();

    expect(metadata.format).toBe("webp");
    expect(output.width).toBe(64);
    expect(output.height).toBe(48);
    expect(metadata.exif).toBeUndefined();
    expect(metadata.icc).toBeUndefined();
  });

  it("acepta JPEG y WebP aunque el MIME enviado por navegador pueda diferir", async () => {
    const jpeg = await sharp(await makePng()).jpeg().toBuffer();
    const webp = await sharp(await makePng()).webp().toBuffer();

    await expect(sanitizeListingImage(jpeg)).resolves.toMatchObject({ width: 64, height: 48 });
    await expect(sanitizeListingImage(webp)).resolves.toMatchObject({ width: 64, height: 48 });
  });

  it("rechaza archivos vacíos, demasiado grandes y datos corruptos", async () => {
    await expect(sanitizeListingImage(Buffer.alloc(0))).rejects.toThrow("invalid_file_size");
    await expect(sanitizeListingImage(Buffer.alloc(MAX_LISTING_IMAGE_INPUT_BYTES + 1))).rejects.toThrow("invalid_file_size");
    await expect(sanitizeListingImage(Buffer.from("no es una imagen"))).rejects.toThrow("invalid_image");
  });

  it("rechaza dimensiones mayores al límite y formatos no admitidos", async () => {
    await expect(sanitizeListingImage(await makePng(4001, 2))).rejects.toThrow("invalid_image_format");
    await expect(sanitizeListingImage(Buffer.from("<svg xmlns=\"http://www.w3.org/2000/svg\"/>"))).rejects.toThrow();
  });
});
