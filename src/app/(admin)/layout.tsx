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
    <div className="private-shell">
      <header className="private-header">
        <SiteBrand />
        <div className="site-header__actions">
          <p className="private-header__label">Administración</p>
          {context.isAdmin ? <Link className="quiet-link" href="/admin">Resumen</Link> : null}
          {context.isAdmin ? <Link className="quiet-link" href="/admin/finanzas">Finanzas</Link> : null}
          {context.isAdmin ? <Link className="quiet-link" href="/admin/configuracion">Configuración</Link> : null}
          {context.isAdmin ? <Link className="quiet-link" href="/admin/configuracion/general">Identidad</Link> : null}
          {context.isAdmin ? <Link className="quiet-link" href="/admin/configuracion/publicaciones">Límites</Link> : null}
          {context.isAdmin ? <Link className="quiet-link" href="/admin/sostenibilidad">Sostenibilidad</Link> : null}
          {canManageAccounts ? <Link className="quiet-link" href="/admin/usuarios">Cuentas</Link> : null}
          {canManageAccounts ? <Link className="quiet-link" href="/admin/eliminaciones">Eliminaciones</Link> : null}
          {canManageAccounts ? <Link className="quiet-link" href="/admin/auditoria">Auditoría</Link> : null}
          {canReviewIdentity ? <Link className="quiet-link" href="/admin/verificaciones">Verificación</Link> : null}
          {canModerate ? <Link className="quiet-link" href="/admin/publicaciones">Publicaciones</Link> : null}
          {canModerate ? <Link className="quiet-link" href="/admin/reportes">Reportes</Link> : null}
          {canModerate ? <Link className="quiet-link" href="/admin/resenas">Reseñas</Link> : null}
          {canModerate ? <Link className="quiet-link" href="/admin/disputas">Disputas</Link> : null}
          {context.isAdmin ? <Link className="quiet-link" href="/admin/permisos">Permisos</Link> : null}
          <Link className="quiet-link" href="/">Volver al inicio</Link>
        </div>
      </header>
      <main className="admin-main">{children}</main>
    </div>
  );
}
