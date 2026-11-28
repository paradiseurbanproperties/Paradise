import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import "@/styles/tokens.css";

const themeBootstrapScript =
  "(()=>{const key='paradise-theme';let theme='light';try{const saved=localStorage.getItem(key);theme=saved==='light'||saved==='dark'?saved:(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light')}catch{theme=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}document.documentElement.dataset.theme=theme})()";

export const metadata: Metadata = {
  title: {
    default: "Paradise | Economía circular",
    template: "%s | Paradise",
  },
  applicationName: "Paradise",
  description: "Dale una segunda vida. Construye un mejor planeta.",
  alternates: { canonical: "/" },
  icons: { icon: "/icons/favicon.svg" },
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
