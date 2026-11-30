import type { MetadataRoute } from "next";
import { getPublicSiteUrl } from "@/lib/supabase/config";

const publicProduction = process.env.VERCEL === "1" && process.env.VERCEL_ENV === "production";

export default function robots(): MetadataRoute.Robots {
  if (!publicProduction) {
    return { rules: { userAgent: "*", disallow: "/" } };
  }

  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin/", "/cuenta/", "/iniciar-sesion", "/registro", "/recuperar", "/nueva-contrasena", "/auth/", "/api/"],
    },
    sitemap: new URL("/sitemap.xml", getPublicSiteUrl()).toString(),
  };
}
