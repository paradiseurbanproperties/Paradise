import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { SiteBrand } from "@/components/layout/site-brand";
import { getAdminAal2Context } from "@/features/admin/authorization";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const context = await getAdminAal2Context();
  if (!context.user) redirect("/iniciar-sesion?next=/admin");
  if (!context.isAdmin) redirect("/");
  if (!context.isAal2) redirect("/cuenta/seguridad?mfa=required");

  return (
    <div className="private-shell">
      <header className="private-header">
        <SiteBrand />
        <div className="site-header__actions">
          <p className="private-header__label">Administración</p>
          <Link className="quiet-link" href="/admin">Resumen</Link>
          <Link className="quiet-link" href="/admin/usuarios">Cuentas</Link>
          <Link className="quiet-link" href="/admin/auditoria">Auditoría</Link>
          <Link className="quiet-link" href="/admin/verificaciones">Revisión</Link>
          <Link className="quiet-link" href="/admin/publicaciones">Publicaciones</Link>
          <Link className="quiet-link" href="/admin/reportes">Reportes</Link>
          <Link className="quiet-link" href="/admin/resenas">Reseñas</Link>
          <Link className="quiet-link" href="/">Volver al inicio</Link>
        </div>
      </header>
      <main className="admin-main">{children}</main>
    </div>
  );
}
