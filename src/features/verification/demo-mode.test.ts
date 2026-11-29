import { afterEach, describe, expect, it, vi } from "vitest";
import { isIdentityDemoEnabled } from "@/features/verification/demo-mode";

afterEach(() => vi.unstubAllEnvs());

describe("modo ficticio de verificación", () => {
  it("permite solo el entorno local con activación explícita", () => {
    vi.stubEnv("PARADISE_IDENTITY_DEMO_ENABLED", "true");
    vi.stubEnv("PARADISE_DEPLOYMENT_ENV", "development");
    vi.stubEnv("VERCEL", "");
    vi.stubEnv("VERCEL_ENV", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:54321");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "local-test-key");
    vi.stubEnv("NODE_ENV", "production");

    expect(isIdentityDemoEnabled()).toBe(true);
  });

  it("desactiva el modo en Production aunque el flag esté activo", () => {
    vi.stubEnv("PARADISE_IDENTITY_DEMO_ENABLED", "true");
    vi.stubEnv("PARADISE_DEPLOYMENT_ENV", "production");
    vi.stubEnv("VERCEL", "");
    vi.stubEnv("VERCEL_ENV", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:54321");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "local-test-key");

    expect(isIdentityDemoEnabled()).toBe(false);
  });

  it("rechaza Supabase remoto aunque el flag esté activo", () => {
    vi.stubEnv("PARADISE_IDENTITY_DEMO_ENABLED", "true");
    vi.stubEnv("PARADISE_DEPLOYMENT_ENV", "development");
    vi.stubEnv("VERCEL", "");
    vi.stubEnv("VERCEL_ENV", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "local-test-key");

    expect(isIdentityDemoEnabled()).toBe(false);
  });

  it("rechaza cualquier despliegue Vercel", () => {
    vi.stubEnv("PARADISE_IDENTITY_DEMO_ENABLED", "true");
    vi.stubEnv("PARADISE_DEPLOYMENT_ENV", "preview");
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:54321");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "local-test-key");

    expect(isIdentityDemoEnabled()).toBe(false);
  });
});
