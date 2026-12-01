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
    ...(context.isAdmin ? [{ href: "/admin", icon: "grid" as const, label: "Resumen" }] : []),
    ...(canModerate ? [{ href: "/admin/publicaciones", icon: "archive" as const, label: "Publicaciones" }] : []),
    ...(canModerate ? [{ href: "/admin/instituciones", icon: "users" as const, label: "Instituciones" }] : []),
    ...(canReviewIdentity ? [{ href: "/admin/verificaciones", icon: "badge-check" as const, label: "Verificaciones" }] : []),
    ...(canManageAccounts ? [{ href: "/admin/usuarios", icon: "users" as const, label: "Cuentas" }] : []),
    ...(canModerate ? [{ href: "/admin/reportes", icon: "flag" as const, label: "Reportes" }] : []),
    ...(canModerate ? [{ href: "/admin/resenas", icon: "star" as const, label: "Reseñas" }] : []),
    ...(canModerate ? [{ href: "/admin/disputas", icon: "scale" as const, label: "Disputas" }] : []),
    ...(context.isAdmin ? [{ href: "/admin/finanzas", icon: "receipt" as const, label: "Finanzas" }] : []),
    ...(context.isAdmin ? [{ href: "/admin/cartera", icon: "wallet" as const, label: "Retiros" }] : []),
    ...(context.isAdmin ? [{ href: "/admin/sostenibilidad", icon: "leaf" as const, label: "Sostenibilidad" }] : []),
    ...(context.isAdmin ? [{ href: "/admin/configuracion", icon: "settings" as const, label: "Configuración" }] : []),
    ...(context.isAdmin ? [{ href: "/admin/configuracion/general", icon: "id-card" as const, label: "Identidad" }] : []),
    ...(context.isAdmin ? [{ href: "/admin/configuracion/publicaciones", icon: "file-search" as const, label: "Límites de publicación" }] : []),
    ...(canManageAccounts ? [{ href: "/admin/eliminaciones", icon: "trash" as const, label: "Eliminaciones" }] : []),
    ...(canManageAccounts ? [{ href: "/admin/auditoria", icon: "history" as const, label: "Auditoría" }] : []),
    ...(context.isAdmin ? [{ href: "/admin/permisos", icon: "key" as const, label: "Permisos" }] : []),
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
