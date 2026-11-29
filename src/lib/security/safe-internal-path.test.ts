import { describe, expect, it } from "vitest";
import { getSafeInternalPath } from "@/lib/security/safe-internal-path";

describe("getSafeInternalPath", () => {
  it("keeps paths on the same site, including query parameters", () => {
    expect(getSafeInternalPath("/cuenta/perfil?edit=1#nombre")).toBe("/cuenta/perfil?edit=1#nombre");
  });

  it.each(["https://example.com", "//example.com", "/\\example.com", "", null, undefined])(
    "uses a safe fallback for external or empty destinations (%s)",
    (value) => expect(getSafeInternalPath(value)).toBe("/cuenta"),
  );
});
