import type { ReactNode } from "react";
import Link from "next/link";
import { SiteBrand } from "@/components/layout/site-brand";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function AccountLayout({ children }: { children: ReactNode }) {
  return (
    <div className="private-shell private-shell--account">
      <aside className="account-sidebar">
        <SiteBrand />
        <span className="private-header__label">Mi cuenta</span>
        <nav aria-label="Navegación de cuenta" className="account-sidebar__nav">
          <Link href="/cuenta">Resumen</Link>
          <Link href="/cuenta/publicaciones">Mis publicaciones</Link>
          <Link href="/cuenta/operaciones">Compras y ventas</Link>
          <Link href="/cuenta/mensajes">Mensajes</Link>
          <Link href="/cuenta/favoritos">Favoritos</Link>
          <Link href="/cuenta/notificaciones">Notificaciones</Link>
          <Link href="/cuenta/impacto">Mi impacto</Link>
          <Link href="/cuenta/perfil">Perfil público</Link>
          <Link href="/cuenta/verificacion">Verificación</Link>
          <Link href="/cuenta/seguridad">Seguridad</Link>
          <Link href="/cuenta/disputas">Disputas</Link>
          <Link href="/cuenta/reportes">Reportes</Link>
        </nav>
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
