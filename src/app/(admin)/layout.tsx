import type { ReactNode } from "react";
import Link from "next/link";
import { SiteBrand } from "@/components/layout/site-brand";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div className="private-shell">
      <header className="private-header">
        <SiteBrand />
        <div className="site-header__actions">
          <p className="private-header__label">Administración</p>
          <Link className="quiet-link" href="/">Volver al inicio</Link>
        </div>
      </header>
      <main className="admin-main">{children}</main>
    </div>
  );
}
