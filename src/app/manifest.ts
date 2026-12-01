import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Paradise | Economía circular",
    short_name: "Paradise",
    description: "Dale una segunda vida. Construye un mejor planeta.",
    lang: "es-MX",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#F3F0E5",
    theme_color: "#234B37",
    icons: [
      {
        src: "/icons/paradise-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icons/paradise-512.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/icons/apple-touch-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  };
}
