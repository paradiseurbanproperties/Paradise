import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { SiteBrand } from "@/components/layout/site-brand";
import { PanelNavigation, type PanelNavigationItem } from "@/components/layout/panel-navigation";
import { getAdminAal2Context, hasAdminPermission } from "@/features/admin/authorization";

export const metadata: Metadata = { robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const context = await getAdminAal2Context();
  if (!context.user) redirect("/iniciar-sesion?next=/admin");
  const canManageAccounts = hasAdminPermission(context, "accounts");
  const canReviewIdentity = hasAdminPermission(context, "verification");
  const canModerate = hasAdminPermission(context, "moderation");
  if (!context.isAdmin && !canManageAccounts && !canReviewIdentity && !canModerate) redirect("/");
  if (!context.isAal2) redirect("/cuenta/seguridad?mfa=required");

  const adminNavigation: PanelNavigationItem[] = [
    ...(context.isAdmin ? [{ href: "/admin", label: "Resumen" }] : []),
    ...(canModerate ? [{ href: "/admin/publicaciones", label: "Publicaciones" }] : []),
    ...(canReviewIdentity ? [{ href: "/admin/verificaciones", label: "Verificaciones" }] : []),
    ...(canManageAccounts ? [{ href: "/admin/usuarios", label: "Cuentas" }] : []),
    ...(canModerate ? [{ href: "/admin/reportes", label: "Reportes" }] : []),
    ...(canModerate ? [{ href: "/admin/resenas", label: "Reseñas" }] : []),
    ...(canModerate ? [{ href: "/admin/disputas", label: "Disputas" }] : []),
    ...(context.isAdmin ? [{ href: "/admin/finanzas", label: "Finanzas" }] : []),
    ...(context.isAdmin ? [{ href: "/admin/sostenibilidad", label: "Sostenibilidad" }] : []),
    ...(context.isAdmin ? [{ href: "/admin/configuracion", label: "Configuración" }] : []),
    ...(context.isAdmin ? [{ href: "/admin/configuracion/general", label: "Identidad" }] : []),
    ...(context.isAdmin ? [{ href: "/admin/configuracion/publicaciones", label: "Límites de publicación" }] : []),
    ...(canManageAccounts ? [{ href: "/admin/eliminaciones", label: "Eliminaciones" }] : []),
    ...(canManageAccounts ? [{ href: "/admin/auditoria", label: "Auditoría" }] : []),
    ...(context.isAdmin ? [{ href: "/admin/permisos", label: "Permisos" }] : []),
  ];

  return (
    <div className="private-shell admin-shell">
      <aside className="admin-sidebar">
        <SiteBrand />
        <p className="private-header__label">Administración</p>
        <PanelNavigation ariaLabel="Navegación administrativa" className="admin-sidebar__nav" items={adminNavigation} />
        <Link className="admin-sidebar__back" href="/">Volver al marketplace</Link>
      </aside>
      <div className="admin-workspace">
        <header className="admin-topbar">
          <span className="private-header__label">Paradise · Operación</span>
          <Link className="quiet-link" href="/">Ver marketplace</Link>
        </header>
        <main className="admin-main">{children}</main>
      </div>
    </div>
  );
}
