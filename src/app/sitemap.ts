import type { MetadataRoute } from "next";
import { getPublicSiteUrl } from "@/lib/supabase/config";

const publicProduction = process.env.VERCEL === "1" && process.env.VERCEL_ENV === "production";

export default function sitemap(): MetadataRoute.Sitemap {
  if (!publicProduction) return [];

  const baseUrl = getPublicSiteUrl();
  return ["/", "/publicaciones", "/impacto", "/politica-de-publicaciones", "/terminos", "/privacidad"].map((path) => ({
    url: new URL(path, baseUrl).toString(),
  }));
}
