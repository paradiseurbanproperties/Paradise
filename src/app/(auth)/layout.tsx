import type { ReactNode } from "react";
import { SiteBrand } from "@/components/layout/site-brand";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="private-shell">
      <header className="private-header">
        <SiteBrand />
        <p className="private-header__label">Acceso seguro a Paradise</p>
      </header>
      <main className="auth-main">{children}</main>
    </div>
  );
}
