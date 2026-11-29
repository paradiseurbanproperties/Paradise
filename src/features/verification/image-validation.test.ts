import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { sanitizeFictitiousIdentityFixture } from "@/features/verification/image-validation";

const fixture = await readFile(resolve(process.cwd(), "public/demo/verificacion-ficticia.png"));

describe("sanitización de la demostración de identidad", () => {
  it("acepta solo el fixture exacto y lo reescribe como JPEG sin metadata", async () => {
    const output = await sanitizeFictitiousIdentityFixture(fixture);
    const metadata = await sharp(output).metadata();
    expect(metadata.format).toBe("jpeg");
    expect(metadata.width).toBe(960);
    expect(metadata.height).toBe(600);
    expect(metadata.exif).toBeUndefined();
    expect(metadata.icc).toBeUndefined();
  });

  it("rechaza bytes manipulados aunque tengan un formato de imagen válido", async () => {
    const mutated = Buffer.from(fixture);
    mutated[mutated.length - 1] ^= 1;
    await expect(sanitizeFictitiousIdentityFixture(mutated)).rejects.toThrow("fixture_not_allowed");
  });

  it("rechaza un archivo que no es imagen", async () => {
    await expect(sanitizeFictitiousIdentityFixture(Buffer.from("no es una imagen")))
      .rejects.toThrow("fixture_not_allowed");
  });

  it("rechaza un archivo por encima del máximo antes de procesarlo", async () => {
    const oversized = Buffer.alloc(4 * 1024 * 1024 + 1);
    await expect(sanitizeFictitiousIdentityFixture(oversized)).rejects.toThrow("invalid_file_size");
  });
});
