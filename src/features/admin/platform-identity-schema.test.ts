import { describe, expect, it } from "vitest";
import { adminPlatformIdentityFormSchema, publicPlatformIdentitySchema } from "@/features/admin/platform-identity-schema";

describe("platform identity settings", () => {
  it("normalizes the official email and accepts an omitted contact", () => {
    expect(adminPlatformIdentityFormSchema.parse({
      siteName: "  Paradise  ",
      tagline: " Reutiliza.",
      supportEmail: "AYUDA@PARADISE.EXAMPLE",
      clientRequestId: "97100000-0000-4000-8000-000000000001",
    })).toMatchObject({ siteName: "Paradise", tagline: "Reutiliza.", supportEmail: "ayuda@paradise.example" });
    expect(adminPlatformIdentityFormSchema.parse({
      siteName: "Paradise",
      tagline: "Reutiliza.",
      supportEmail: "",
      clientRequestId: "97100000-0000-4000-8000-000000000001",
    }).supportEmail).toBeNull();
  });

  it("rejects invalid name, email, request id, and unknown fields", () => {
    const base = {
      siteName: "Paradise",
      tagline: "Reutiliza.",
      supportEmail: "",
      clientRequestId: "97100000-0000-4000-8000-000000000001",
    };
    expect(adminPlatformIdentityFormSchema.safeParse({ ...base, siteName: "   " }).success).toBe(false);
    expect(adminPlatformIdentityFormSchema.safeParse({ ...base, supportEmail: "mal correo" }).success).toBe(false);
    expect(adminPlatformIdentityFormSchema.safeParse({ ...base, clientRequestId: "not-a-uuid" }).success).toBe(false);
    expect(adminPlatformIdentityFormSchema.safeParse({ ...base, updatedBy: "admin" }).success).toBe(false);
  });

  it("accepts only the public identity projection shape", () => {
    expect(publicPlatformIdentitySchema.safeParse({ siteName: "Paradise", tagline: "Reutiliza.", supportEmail: null }).success).toBe(true);
    expect(publicPlatformIdentitySchema.safeParse({ siteName: "Paradise", tagline: "Reutiliza.", supportEmail: null, updatedBy: "user-id" }).success).toBe(false);
  });
});
