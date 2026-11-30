import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { SiteBrand } from "@/components/layout/site-brand";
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

  return (
    <div className="private-shell admin-shell">
      <aside className="admin-sidebar">
        <SiteBrand />
        <p className="private-header__label">Administración</p>
        <nav aria-label="Navegación administrativa" className="admin-sidebar__nav">
          {context.isAdmin ? <Link href="/admin">Resumen</Link> : null}
          {canModerate ? <Link href="/admin/publicaciones">Publicaciones</Link> : null}
          {canReviewIdentity ? <Link href="/admin/verificaciones">Verificaciones</Link> : null}
          {canManageAccounts ? <Link href="/admin/usuarios">Cuentas</Link> : null}
          {canModerate ? <Link href="/admin/reportes">Reportes</Link> : null}
          {canModerate ? <Link href="/admin/resenas">Reseñas</Link> : null}
          {canModerate ? <Link href="/admin/disputas">Disputas</Link> : null}
          {context.isAdmin ? <Link href="/admin/finanzas">Finanzas</Link> : null}
          {context.isAdmin ? <Link href="/admin/sostenibilidad">Sostenibilidad</Link> : null}
          {context.isAdmin ? <Link href="/admin/configuracion">Configuración</Link> : null}
          {context.isAdmin ? <Link href="/admin/configuracion/general">Identidad</Link> : null}
          {context.isAdmin ? <Link href="/admin/configuracion/publicaciones">Límites de publicación</Link> : null}
          {canManageAccounts ? <Link href="/admin/eliminaciones">Eliminaciones</Link> : null}
          {canManageAccounts ? <Link href="/admin/auditoria">Auditoría</Link> : null}
          {context.isAdmin ? <Link href="/admin/permisos">Permisos</Link> : null}
        </nav>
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
