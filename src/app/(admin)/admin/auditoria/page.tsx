import Link from "next/link";
import { notFound } from "next/navigation";
import { platformTimeZone } from "@/config/locale";
import {
  adminPermissionLabels,
  accountActionReasonLabels,
  accountStatusLabels,
  financeAuditReasons,
  permissionAuditReasonLabels,
} from "@/features/admin/account-schema";
import { getAdminAuditEvents } from "@/features/admin/accounts-repository";

export const metadata = { title: "Auditoría administrativa" };

export default async function AdminAuditPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const query = await searchParams;
  const rawPage = query.page ?? "1";
  const page = /^[1-9]\d{0,2}$/.test(rawPage) ? Number(rawPage) : 0;
  if (!page || page > 101) notFound();

  const offset = (page - 1) * 50;
  const result = await getAdminAuditEvents(offset);
  if (!result.authorized) notFound();

  return (
    <section aria-labelledby="admin-audit-title" className="admin-audit">
      <header className="admin-dashboard__header">
        <div>
          <p className="eyebrow">Administración · MFA AAL2</p>
          <h1 id="admin-audit-title">Auditoría de acciones.</h1>
          <p className="admin-dashboard__intro">Registro cronológico de cambios de cuenta, permisos y tasa financiera. La bitácora no muestra correos, documentos, motivos de texto libre ni contenido privado.</p>
        </div>
      </header>

      {result.error || !result.data ? (
        <p className="privacy-notice" role="alert">No se pudo consultar la auditoría de forma segura.</p>
      ) : result.data.items.length ? (
        <>
          <p className="admin-users__count" role="status">{result.data.total} eventos · página {page}</p>
          <ol className="admin-audit-list">
            {result.data.items.map((event) => (
              <li className="admin-audit-card" key={event.eventId}>
                <div className="admin-audit-card__heading">
                  <div>
                    <h2>{event.action === "account_status_changed"
                      ? "Estado de cuenta actualizado"
                      : event.action === "commission_rule_changed"
                        ? "Tasa de comisión actualizada"
                        : `Permiso de ${event.permissionCode ? adminPermissionLabels[event.permissionCode] : "administración"} ${event.action === "admin_permission_granted" ? "concedido" : "retirado"}`}</h2>
                    <p>{event.actorUsername ? `@${event.actorUsername}` : "Cuenta administradora no disponible"}{event.action === "commission_rule_changed" ? " cambió la configuración financiera" : ` actualizó a ${event.subjectUsername ? `@${event.subjectUsername}` : "una cuenta no disponible"}`}</p>
                  </div>
                  <time dateTime={event.createdAt}>{new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short", timeZone: platformTimeZone }).format(new Date(event.createdAt))}</time>
                </div>
                <dl className="admin-audit-card__facts">
                  <div><dt>Resultado</dt><dd>Realizado</dd></div>
                  {event.action === "account_status_changed" && event.previousStatus && event.newStatus
                    ? <div><dt>Cambio</dt><dd>{accountStatusLabels[event.previousStatus]} → {accountStatusLabels[event.newStatus]}</dd></div>
                    : null}
                  {event.action === "commission_rule_changed" && event.previousRateBps !== null && event.newRateBps !== null
                    ? <div><dt>Tasa anterior y nueva</dt><dd>{(event.previousRateBps / 100).toFixed(2)}% → {(event.newRateBps / 100).toFixed(2)}%</dd></div>
                    : null}
                  <div><dt>Motivo registrado</dt><dd>{financeAuditReasons.includes(event.reasonCode as (typeof financeAuditReasons)[number])
                    ? "Cambio de tasa de comisión"
                    : event.reasonCode in accountActionReasonLabels
                      ? accountActionReasonLabels[event.reasonCode as keyof typeof accountActionReasonLabels]
                      : permissionAuditReasonLabels[event.reasonCode as keyof typeof permissionAuditReasonLabels]}</dd></div>
                </dl>
              </li>
            ))}
          </ol>
          <nav aria-label="Páginas de auditoría" className="admin-pagination">
            {page > 1 ? <Link className="button button--secondary" href={`/admin/auditoria?page=${page - 1}`}>Anterior</Link> : <span />}
            {page < 101 && result.data.items.length === 50 ? <Link className="button button--secondary" href={`/admin/auditoria?page=${page + 1}`}>Siguiente</Link> : null}
          </nav>
        </>
      ) : <p className="empty-state">Aún no hay cambios de cuenta registrados.</p>}
    </section>
  );
}
