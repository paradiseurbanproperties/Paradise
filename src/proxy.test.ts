import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { describe, expect, it } from "vitest";
import { config } from "@/proxy";

describe("Supabase session proxy matcher", () => {
  it.each(["/", "/publicaciones/0673eb6b-f6de-4967-863b-736fdbcf2a11", "/cuenta", "/api/verificaciones/identidad"])(
    "keeps session refresh on application routes (%s)",
    (url) => expect(unstable_doesMiddlewareMatch({ config, url })).toBe(true),
  );

  it.each(["/_next/static/chunk.js", "/_next/image", "/fonts/dm-sans-latin.woff2", "/icons/favicon.svg", "/images/brand/photo.webp", "/manifest.webmanifest"])(
    "skips session refresh for public assets (%s)",
    (url) => expect(unstable_doesMiddlewareMatch({ config, url })).toBe(false),
  );
});
