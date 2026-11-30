import Link from "next/link";
import { notFound } from "next/navigation";
import { getAdminPermissionAssignments } from "@/features/admin/permission-repository";
import {
  adminPermissionsQuerySchema,
  permissionLabels,
  permissionReasonLabels,
  type AdminPermissionAssignment,
  type AdminPermissionCode,
} from "@/features/admin/permission-schema";
import { setAdminUserPermissionAction } from "@/features/admin/permission-actions";

export const metadata = { title: "Permisos administrativos" };

const accountStatusLabels: Record<AdminPermissionAssignment["accountStatus"], string> = {
  active: "Activa",
  suspended: "Suspendida",
  restricted: "Restringida",
  closed: "Cerrada",
};

const permissionCodes: AdminPermissionCode[] = ["accounts", "verification", "moderation"];

function hasMoreItems(total: string, offset: number, visibleCount: number) {
  const firstUnseenIndex = String(offset + visibleCount);
  return total.length > firstUnseenIndex.length
    || (total.length === firstUnseenIndex.length && total > firstUnseenIndex);
}

export default async function AdminPermissionsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string; change?: string }>;
}) {
  const query = await searchParams;
  const parsedQuery = adminPermissionsQuerySchema.safeParse(query);
  if (!parsedQuery.success) notFound();

  const { q, page } = parsedQuery.data;
  const offset = (page - 1) * 25;
  const result = await getAdminPermissionAssignments(q, offset);
  if (!result.authorized) notFound();

  const hasNextPage = Boolean(result.data && page < 201 && hasMoreItems(result.data.total, offset, result.data.items.length));
  const searchParamsForPage = new URLSearchParams();
  if (q) searchParamsForPage.set("q", q);
  const pageHref = (targetPage: number) => {
    const params = new URLSearchParams(searchParamsForPage);
    params.set("page", String(targetPage));
    return `/admin/permisos?${params.toString()}`;
  };

  return (
    <section aria-labelledby="admin-permissions-title" className="admin-users">
      <header className="admin-dashboard__header">
        <div>
          <p className="eyebrow">Administración global · MFA AAL2</p>
          <h1 id="admin-permissions-title">Permisos por módulo.</h1>
          <p className="admin-dashboard__intro">Delega acceso a cuentas, verificación o moderación. Cada cambio efectivo queda en la bitácora. La asignación no concede acceso a finanzas ni convierte a la persona en administradora global.</p>
        </div>
      </header>

      {query.change === "saved" ? <p className="form-feedback form-feedback--success" role="status">El permiso se actualizó y quedó registrado en la auditoría.</p> : null}
      {query.change === "unchanged" ? <p className="privacy-notice" role="status">La asignación ya tenía ese estado; no se creó un evento duplicado.</p> : null}
      {query.change === "conflict" ? <p className="privacy-notice" role="alert">La cuenta no puede recibir este alcance o requiere otro flujo.</p> : null}
      {query.change === "invalid" ? <p className="field-error" role="alert">La acción solicitada no es válida.</p> : null}
      {query.change === "error" ? <p className="field-error" role="alert">No se pudo guardar el cambio.</p> : null}

      <form action="/admin/permisos" className="admin-account-search" method="get">
        <label className="form-field" htmlFor="permission-query">
          <span>Buscar por usuario o nombre público</span>
          <input autoComplete="off" id="permission-query" maxLength={64} minLength={2} name="q" placeholder="Ej. mariana_88" type="search" defaultValue={q} />
        </label>
        <button className="button button--primary" type="submit">Buscar</button>
      </form>

      {result.error || !result.data ? (
        <p className="privacy-notice" role="alert">No se pudo consultar el directorio de permisos.</p>
      ) : (
        <>
          <p className="admin-users__count" role="status">{result.data.total} cuentas encontradas · página {page}</p>
          {result.data.items.length ? (
            <ol className="admin-account-list">
              {result.data.items.map((account) => {
                const canAssign = account.emailConfirmed
                  && account.accountStatus === "active"
                  && !account.isFullAdmin
                  && account.userId !== result.actorUserId;
                return (
                  <li className="admin-account-card" key={account.userId}>
                    <div className="admin-account-card__identity">
                      <div>
                        <h2>{account.displayName}</h2>
                        <p>@{account.username}{account.isFullAdmin ? <span className="admin-account-card__admin">Administración global</span> : null}</p>
                      </div>
                      <span className={`admin-account-status admin-account-status--${account.accountStatus}`}>{accountStatusLabels[account.accountStatus]}</span>
                    </div>
                    <dl className="admin-account-card__facts">
                      <div><dt>Correo</dt><dd>{account.emailConfirmed ? "Confirmado" : "Sin confirmar"}</dd></div>
                      <div><dt>Accesos actuales</dt><dd>{account.isFullAdmin ? "Todos los módulos" : account.permissions.length ? account.permissions.map((permission) => permissionLabels[permission]).join(", ") : "Sin permisos"}</dd></div>
                    </dl>
                    {account.isFullAdmin ? <p className="field-hint">Las cuentas globales se administran mediante un proceso separado.</p> : null}
                    {!account.isFullAdmin && !canAssign ? <p className="field-hint">Para asignar permisos, la cuenta debe estar activa, tener el correo confirmado y pertenecer a otra persona.</p> : null}
                    {canAssign ? (
                      <div className="admin-permission-controls">
                        {permissionCodes.map((permission) => {
                          const granted = account.permissions.includes(permission);
                          return (
                            <form action={setAdminUserPermissionAction} className="admin-account-card__controls" key={permission}>
                              <input name="userId" type="hidden" value={account.userId} />
                              <input name="permission" type="hidden" value={permission} />
                              <input name="granted" type="hidden" value={String(!granted)} />
                              {q ? <input name="q" type="hidden" value={q} /> : null}
                              <strong>{permissionLabels[permission]}</strong>
                              <label className="form-field" htmlFor={`${permission}-${account.userId}`}>
                                <span>Motivo</span>
                                <select defaultValue={granted ? "access_removed" : "access_approved"} id={`${permission}-${account.userId}`} name="reasonCode">
                                  {Object.entries(permissionReasonLabels)
                                    .filter(([reason]) => granted ? reason !== "access_approved" : reason !== "access_removed")
                                    .map(([reason, label]) => <option key={reason} value={reason}>{label}</option>)}
                                </select>
                              </label>
                              <button className={granted ? "button button--secondary" : "button button--primary"} type="submit">{granted ? "Retirar" : "Conceder"}</button>
                            </form>
                          );
                        })}
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ol>
          ) : <p className="empty-state">No hay cuentas que coincidan con la búsqueda.</p>}
          <nav aria-label="Páginas del directorio de permisos" className="admin-pagination">
            {page > 1 ? <Link className="button button--secondary" href={pageHref(page - 1)}>Anterior</Link> : <span />}
            {hasNextPage ? <Link className="button button--secondary" href={pageHref(page + 1)}>Siguiente</Link> : null}
          </nav>
        </>
      )}
      <p className="admin-users__policy">Los alcances requieren correo confirmado, cuenta activa y AAL2 en cada operación. Solo un administrador global con MFA puede concederlos o retirarlos. Los permisos de soporte y finanzas no están habilitados.</p>
    </section>
  );
}
