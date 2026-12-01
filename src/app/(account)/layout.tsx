import type { ReactNode } from "react";
import Link from "next/link";
import { SiteBrand } from "@/components/layout/site-brand";
import { PanelNavigation, type PanelNavigationItem } from "@/components/layout/panel-navigation";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false } };

const accountNavigation: PanelNavigationItem[] = [
  { href: "/cuenta", icon: "grid", label: "Resumen" },
  { href: "/cuenta/publicaciones", icon: "archive", label: "Mis publicaciones" },
  { href: "/cuenta/operaciones", icon: "shopping-bag", label: "Compras y ventas" },
  { href: "/cuenta/cartera", icon: "wallet", label: "Cartera" },
  { href: "/cuenta/mensajes", icon: "message", label: "Mensajes" },
  { href: "/cuenta/favoritos", icon: "star", label: "Favoritos" },
  { href: "/cuenta/notificaciones", icon: "bell", label: "Notificaciones" },
  { href: "/cuenta/impacto", icon: "leaf", label: "Mi impacto" },
  { href: "/cuenta/donaciones", icon: "users", label: "Donaciones" },
  { href: "/cuenta/perfil", icon: "user", label: "Perfil público" },
  { href: "/cuenta/verificacion", icon: "badge-check", label: "Verificación" },
  { href: "/cuenta/seguridad", icon: "shield", label: "Seguridad" },
  { href: "/cuenta/disputas", icon: "scale", label: "Disputas" },
  { href: "/cuenta/reportes", icon: "flag", label: "Reportes" },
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
