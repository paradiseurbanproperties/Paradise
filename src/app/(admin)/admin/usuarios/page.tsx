import Link from "next/link";
import { notFound } from "next/navigation";
import { platformTimeZone } from "@/config/locale";
import { setAdminAccountStatusAction } from "@/features/admin/account-actions";
import {
  accountActionReasonLabels,
  accountActionReasons,
  accountStatusLabels,
  adminAccountsQuerySchema,
  type AdminAccount,
} from "@/features/admin/account-schema";
import { getAdminAccounts } from "@/features/admin/accounts-repository";

export const metadata = { title: "Cuentas de usuario" };

const verificationStatusLabels: Record<AdminAccount["verificationStatus"], string> = {
  unverified: "Sin verificación",
  pending_review: "Verificación pendiente",
  approved: "Identidad aprobada",
  rejected: "Verificación rechazada",
  resubmission_required: "Requiere nueva solicitud",
  revoked: "Verificación revocada",
  expired: "Solicitud expirada",
};

function hasMoreItems(total: string, offset: number, visibleCount: number) {
  const firstUnseenIndex = String(offset + visibleCount);
  return total.length > firstUnseenIndex.length
    || (total.length === firstUnseenIndex.length && total > firstUnseenIndex);
}

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; page?: string; change?: string }>;
}) {
  const query = await searchParams;
  const parsedQuery = adminAccountsQuerySchema.safeParse(query);
  if (!parsedQuery.success) notFound();

  const { q, status, page } = parsedQuery.data;
  const offset = (page - 1) * 25;
  const result = await getAdminAccounts(q, status, offset);
  if (!result.authorized) notFound();

  const hasNextPage = Boolean(result.data && page < 201 && hasMoreItems(result.data.total, offset, result.data.items.length));
  const formQuery = new URLSearchParams();
  if (q) formQuery.set("q", q);
  if (status) formQuery.set("status", status);
  const pageHref = (targetPage: number) => {
    const params = new URLSearchParams(formQuery);
    params.set("page", String(targetPage));
    return `/admin/usuarios?${params.toString()}`;
  };

  return (
    <section aria-labelledby="admin-users-title" className="admin-users">
      <header className="admin-dashboard__header">
        <div>
          <p className="eyebrow">Administración · MFA AAL2</p>
          <h1 id="admin-users-title">Cuentas de usuario.</h1>
          <p className="admin-dashboard__intro">Consulta nombres públicos, confirmación de correo, verificación de identidad y estado de cuenta. No se muestran correos ni documentos privados.</p>
        </div>
      </header>

      {query.change === "saved" ? <p className="form-feedback form-feedback--success" role="status">El estado se actualizó y quedó registrado en la auditoría.</p> : null}
      {query.change === "unchanged" ? <p className="privacy-notice" role="status">La cuenta ya tenía ese estado; no se creó un evento duplicado.</p> : null}
      {query.change === "conflict" ? <p className="privacy-notice" role="alert">La acción no está permitida para esta cuenta o requiere otro flujo de revisión.</p> : null}
      {query.change === "invalid" ? <p className="field-error" role="alert">Revisa el estado y el motivo. Para reactivar se necesita una solicitud, apelación o revisión aprobada.</p> : null}
      {query.change === "error" ? <p className="field-error" role="alert">No se pudo guardar el cambio.</p> : null}

      <form action="/admin/usuarios" className="admin-account-search" method="get">
        <label className="form-field" htmlFor="account-query">
          <span>Buscar por usuario o nombre público</span>
          <input autoComplete="off" id="account-query" maxLength={64} minLength={2} name="q" placeholder="Ej. mariana_88" type="search" defaultValue={q} />
        </label>
        <label className="form-field" htmlFor="account-status-filter">
          <span>Estado de cuenta</span>
          <select defaultValue={status ?? ""} id="account-status-filter" name="status">
            <option value="">Todos</option>
            {Object.entries(accountStatusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <button className="button button--primary" type="submit">Buscar</button>
      </form>

      {result.error || !result.data ? (
        <p className="privacy-notice" role="alert">No se pudo consultar el directorio de forma segura.</p>
      ) : (
        <>
          <p className="admin-users__count" role="status">{result.data.total} cuentas encontradas · página {page}</p>
          {result.data.items.length ? (
            <ol className="admin-account-list">
              {result.data.items.map((account) => (
                <li className="admin-account-card" key={account.userId}>
                  <div className="admin-account-card__identity">
                    <div>
                      <h2>{account.displayName}</h2>
                      <p>@{account.username}{account.isAdmin ? <span className="admin-account-card__admin">Equipo administrativo</span> : null}</p>
                    </div>
                    <span className={`admin-account-status admin-account-status--${account.accountStatus}`}>{accountStatusLabels[account.accountStatus]}</span>
                  </div>
                  <dl className="admin-account-card__facts">
                    <div><dt>Correo</dt><dd>{account.emailConfirmed ? "Confirmado" : "Sin confirmar"}</dd></div>
                    <div><dt>Identidad</dt><dd>{verificationStatusLabels[account.verificationStatus]}</dd></div>
                    <div><dt>Registro</dt><dd><time dateTime={account.createdAt}>{new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeZone: platformTimeZone }).format(new Date(account.createdAt))}</time></dd></div>
                  </dl>
                  {account.isAdmin || account.accountStatus === "closed" ? (
                    <p className="field-hint">Los cambios de cuentas administradoras o cerradas requieren un flujo independiente.</p>
                  ) : (
                    <form action={setAdminAccountStatusAction} className="admin-account-card__controls">
                      <input name="userId" type="hidden" value={account.userId} />
                      <label className="form-field" htmlFor={`status-${account.userId}`}>
                        <span>Nuevo estado</span>
                        <select defaultValue={account.accountStatus} id={`status-${account.userId}`} name="status">
                          <option value="active">Activa</option>
                          <option value="suspended">Suspendida</option>
                          <option value="restricted">Restringida</option>
                        </select>
                      </label>
                      <label className="form-field" htmlFor={`reason-${account.userId}`}>
                        <span>Motivo controlado</span>
                        <select defaultValue="" id={`reason-${account.userId}`} name="reasonCode" required>
                          <option disabled value="">Selecciona un motivo</option>
                          {accountActionReasons.map((reason) => <option key={reason} value={reason}>{accountActionReasonLabels[reason]}</option>)}
                        </select>
                      </label>
                      <button className="button button--secondary" type="submit">Guardar estado</button>
                    </form>
                  )}
                </li>
              ))}
            </ol>
          ) : <p className="empty-state">No hay cuentas que coincidan con la búsqueda.</p>}
          <nav aria-label="Páginas del directorio" className="admin-pagination">
            {page > 1 ? <Link className="button button--secondary" href={pageHref(page - 1)}>Anterior</Link> : <span />}
            {hasNextPage ? <Link className="button button--secondary" href={pageHref(page + 1)}>Siguiente</Link> : null}
          </nav>
        </>
      )}
      <p className="admin-users__policy">Las cuentas cerradas son terminales y siguen el flujo de privacidad. El equipo de cuentas no puede cambiar su cuenta, ni cuentas del equipo administrativo. No introduzcas motivos de texto libre ni datos sensibles.</p>
    </section>
  );
}
