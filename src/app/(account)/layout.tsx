import type { ReactNode } from "react";
import Link from "next/link";
import { SiteBrand } from "@/components/layout/site-brand";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function AccountLayout({ children }: { children: ReactNode }) {
  return (
    <div className="private-shell">
      <header className="private-header">
        <SiteBrand />
        <Link className="quiet-link" href="/">Volver al inicio</Link>
      </header>
      <main className="private-main">{children}</main>
    </div>
  );
}
