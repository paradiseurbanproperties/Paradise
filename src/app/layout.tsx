import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "maplibre-gl/dist/maplibre-gl.css";
import "./globals.css";
import "@/styles/tokens.css";
import "@/styles/redesign.css";
import "@/styles/motion.css";
import { getPublicSiteUrl } from "@/lib/supabase/config";

const themeBootstrapScript =
  "(()=>{const key='paradise-theme';let preference='system';try{const saved=localStorage.getItem(key);if(saved==='system'||saved==='light'||saved==='dark')preference=saved}catch{}const system=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';const root=document.documentElement;root.dataset.themePreference=preference;root.dataset.theme=preference==='system'?system:preference})()";

export const metadata: Metadata = {
  title: {
    default: "Paradise | Economía circular",
    template: "%s | Paradise",
  },
  applicationName: "Paradise",
  description: "Dale una segunda vida. Construye un mejor planeta.",
  metadataBase: new URL(getPublicSiteUrl()),
  icons: {
    icon: "/icons/favicon.svg",
    apple: "/icons/apple-touch-icon.png",
  },
  openGraph: {
    type: "website",
    locale: "es_MX",
    siteName: "Paradise",
    title: "Paradise | Economía circular",
    description: "Dale una segunda vida. Construye un mejor planeta.",
  },
  twitter: {
    card: "summary",
    title: "Paradise | Economía circular",
    description: "Dale una segunda vida. Construye un mejor planeta.",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#234B37",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html data-scroll-behavior="smooth" lang="es-MX" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{ __html: themeBootstrapScript }}
          id="paradise-theme-bootstrap"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
