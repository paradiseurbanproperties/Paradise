import type { ReactNode } from "react";
import Link from "next/link";
import { SiteBrand } from "@/components/layout/site-brand";

export const dynamic = "force-dynamic";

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
