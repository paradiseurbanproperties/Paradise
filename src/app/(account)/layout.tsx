import type { ReactNode } from "react";
import Link from "next/link";
import { SiteBrand } from "@/components/layout/site-brand";
import { PanelNavigation } from "@/components/layout/panel-navigation";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false } };

const accountNavigation = [
  { href: "/cuenta", label: "Resumen" },
  { href: "/cuenta/publicaciones", label: "Mis publicaciones" },
  { href: "/cuenta/operaciones", label: "Compras y ventas" },
  { href: "/cuenta/mensajes", label: "Mensajes" },
  { href: "/cuenta/favoritos", label: "Favoritos" },
  { href: "/cuenta/notificaciones", label: "Notificaciones" },
  { href: "/cuenta/impacto", label: "Mi impacto" },
  { href: "/cuenta/perfil", label: "Perfil público" },
  { href: "/cuenta/verificacion", label: "Verificación" },
  { href: "/cuenta/seguridad", label: "Seguridad" },
  { href: "/cuenta/disputas", label: "Disputas" },
  { href: "/cuenta/reportes", label: "Reportes" },
];

export default function AccountLayout({ children }: { children: ReactNode }) {
  return (
    <div className="private-shell private-shell--account">
      <aside className="account-sidebar">
        <SiteBrand />
        <span className="private-header__label">Mi cuenta</span>
        <PanelNavigation ariaLabel="Navegación de cuenta" className="account-sidebar__nav" items={accountNavigation} />
        <Link className="account-sidebar__back" href="/">Volver al marketplace</Link>
      </aside>
      <div className="account-workspace">
        <header className="account-topbar">
          <span className="private-header__label">Tu espacio Paradise</span>
          <Link className="quiet-link" href="/">Ver marketplace</Link>
        </header>
        <main className="private-main">{children}</main>
      </div>
    </div>
  );
}
