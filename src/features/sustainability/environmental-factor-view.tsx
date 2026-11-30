import { randomUUID } from "node:crypto";
import Link from "next/link";
import { platformTimeZone } from "@/config/locale";
import {
  environmentalFactorReasonLabels,
  environmentalFactorRetirementReasons,
  environmentalFactorStatusLabels,
  environmentalIndicatorDefinitions,
} from "@/features/sustainability/environmental-factor-constants";
import type { EnvironmentalFactorCatalog } from "@/features/sustainability/environmental-factor-schema";
import {
  reviewEnvironmentalFactorAction,
  submitEnvironmentalFactorAction,
} from "@/features/admin/environmental-factor-actions";

const noticeMessages: Record<string, { kind: "success" | "error"; text: string }> = {
  submitted: { kind: "success", text: "El factor quedó pendiente de revisión independiente. Todavía no participa en cálculos." },
  active: { kind: "success", text: "La revisión aprobó el factor. Sigue fuera de los cálculos hasta implementar y verificar la metodología de impacto." },
  rejected: { kind: "success", text: "El factor quedó rechazado y su decisión se registró en el historial." },
  retired: { kind: "success", text: "El factor se retiró del conjunto vigente y su historial se conservó." },
  forbidden: { kind: "error", text: "La acción requiere administración global con MFA AAL2 y una persona revisora distinta de quien envió el factor." },
  conflict: { kind: "error", text: "El factor cambió de estado. Actualiza la página antes de volver a intentarlo." },
  missing: { kind: "error", text: "El factor ya no está disponible. Actualiza la página." },
  invalid: { kind: "error", text: "Revisa los datos de fuente, metodología, alcance, fechas e incertidumbre." },
  error: { kind: "error", text: "No se confirmó el cambio. Actualiza la página y vuelve a intentarlo." },
};

const eventLabels = {
  submitted: "Enviado a revisión",
  approved: "Aprobado por otra persona administradora",
  rejected: "Rechazado",
  retired: "Retirado",
  superseded: "Sustituido por una nueva versión",
} as const;

export function EnvironmentalFactorView({
  catalog,
  failed,
  change,
  reviewChange,
}: {
  catalog: EnvironmentalFactorCatalog | null;
  failed: boolean;
  change: string;
  reviewChange: string;
}) {
  const notice = noticeMessages[reviewChange || change];
  const activeCount = catalog?.factors.filter((factor) => factor.status === "active").length ?? 0;
  const pendingCount = catalog?.factors.filter((factor) => factor.status === "pending_review").length ?? 0;

  return (
    <section className="admin-environmental-factors" aria-labelledby="admin-environmental-factors-title">
      <header className="admin-dashboard__header">
        <div>
          <p className="eyebrow">Administración · MFA AAL2</p>
          <h1 id="admin-environmental-factors-title">Factores de impacto ambiental.</h1>
          <p className="admin-dashboard__intro">Guarda valores con su fuente, alcance, periodo e incertidumbre. Cada propuesta necesita revisión de otra persona administradora.</p>
        </div>
      </header>

      <nav aria-label="Configuración de Paradise" className="admin-platform-settings__nav">
        <Link className="quiet-link" href="/admin/configuracion">Catálogo</Link>
        <Link className="quiet-link" href="/admin/configuracion/general">Identidad</Link>
        <Link className="quiet-link" href="/admin/configuracion/publicaciones">Publicaciones</Link>
        <Link aria-current="page" className="quiet-link" href="/admin/sostenibilidad">Sostenibilidad</Link>
      </nav>

      {notice ? <p className={notice.kind === "success" ? "form-feedback form-feedback--success" : "form-feedback form-feedback--error"} role={notice.kind === "success" ? "status" : "alert"}>{notice.text}</p> : null}
      {failed || !catalog ? (
        <p className="privacy-notice" role="alert">No se pudo leer el catálogo de factores de manera segura.</p>
      ) : (
        <>
          <aside className="privacy-notice" aria-label="Alcance actual del catálogo">
            <strong>Los factores aprobados aún no se aplican a transacciones ni se publican como impacto.</strong>
            <span>Este módulo conserva fuentes y revisiones. Las cifras solo se calcularán cuando la metodología y los eventos elegibles se implementen y prueben.</span>
          </aside>

          <p className="admin-users__count" role="status">
            {catalog.factors.length} versiones registradas · {pendingCount} pendientes · {activeCount} aprobadas sin cálculo
          </p>

          <section className="admin-dashboard-card" aria-labelledby="environmental-factor-submit-title">
            <h2 id="environmental-factor-submit-title">Registrar una versión de factor</h2>
            <p>Usa únicamente una fuente pública verificable. El envío no confirma que el factor aplique a Paradise o a México.</p>
            {catalog.categories.length ? (
              <form action={submitEnvironmentalFactorAction} className="admin-category-config__form admin-environmental-factors__form">
                <input name="clientRequestId" type="hidden" value={randomUUID()} />
                <label className="form-field"><span>Categoría</span><select name="categoryId" required>{catalog.categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
                <label className="form-field"><span>Indicador</span><select name="indicatorCode" required>{Object.entries(environmentalIndicatorDefinitions).map(([code, definition]) => <option key={code} value={code}>{definition.label} · {definition.unit}</option>)}</select></label>
                <label className="form-field"><span>Valor por artículo elegible</span><input autoComplete="off" inputMode="decimal" maxLength={16} name="factorValue" pattern="(?:0|[1-9][0-9]{0,5})(?:\.[0-9]{1,8})?" placeholder="Ej. 0.125" required /></label>
                <label className="form-field"><span>Incertidumbre (%)</span><input autoComplete="off" inputMode="decimal" maxLength={9} name="uncertaintyPercent" pattern="(?:0|[1-9][0-9]?)(?:\.[0-9]{1,4})?|100(?:\.0{1,4})?" placeholder="Especifica lo que reporta la fuente" required /></label>
                <label className="form-field"><span>Base de la incertidumbre</span><textarea maxLength={1000} minLength={10} name="uncertaintyBasis" rows={3} required /></label>
                <label className="form-field"><span>Nombre de la fuente</span><input autoComplete="off" maxLength={240} name="sourceTitle" required /></label>
                <label className="form-field"><span>URL de la fuente (HTTPS)</span><input autoComplete="url" maxLength={2000} name="sourceUrl" placeholder="https://" required type="url" /></label>
                <label className="form-field"><span>Metodología</span><textarea maxLength={4000} minLength={20} name="methodology" rows={4} required /></label>
                <label className="form-field"><span>Alcance y supuestos</span><textarea maxLength={2000} minLength={10} name="scopeDescription" rows={4} required /></label>
                <label className="form-field"><span>Vigente desde</span><input name="validFrom" required type="date" /></label>
                <label className="form-field"><span>Vigente hasta (opcional)</span><input name="validTo" type="date" /></label>
                <div className="admin-category-config__submit"><button className="button button--primary" type="submit">Enviar a revisión independiente</button></div>
              </form>
            ) : <p className="empty-state">No hay categorías activas para asociar un factor.</p>}
          </section>

          <section className="admin-dashboard__section" aria-labelledby="environmental-factor-list-title">
            <h2 id="environmental-factor-list-title">Versiones y decisiones</h2>
            {catalog.factors.length ? (
              <div className="admin-environmental-factors__list">
                {catalog.factors.map((factor) => (
                  <article className="admin-dashboard-card admin-environmental-factors__card" key={factor.id}>
                    <div className="admin-category-config__item-heading">
                      <div>
                        <p className="eyebrow">{factor.categoryName} · {environmentalIndicatorDefinitions[factor.indicatorCode].label}</p>
                        <h3>Versión {factor.version}: {factor.factorValue} {factor.unit}</h3>
                      </div>
                      <span>{environmentalFactorStatusLabels[factor.status]}</span>
                    </div>
                    <dl className="admin-environmental-factors__details">
                      <div><dt>Fuente</dt><dd><a href={factor.sourceUrl} rel="noreferrer noopener" target="_blank">{factor.sourceTitle}</a></dd></div>
                      <div><dt>Incertidumbre</dt><dd>{factor.uncertaintyPercent}% · {factor.uncertaintyBasis}</dd></div>
                      <div><dt>Metodología</dt><dd>{factor.methodology}</dd></div>
                      <div><dt>Alcance</dt><dd>{factor.scopeDescription}</dd></div>
                      <div><dt>Vigencia</dt><dd>{factor.validFrom}{factor.validTo ? ` a ${factor.validTo}` : " en adelante"}</dd></div>
                      <div><dt>Enviado por</dt><dd>{factor.submittedByUsername ? `@${factor.submittedByUsername}` : "Cuenta administradora no disponible"}</dd></div>
                      {factor.reviewedAt ? <div><dt>Revisado por</dt><dd>{factor.reviewedByUsername ? `@${factor.reviewedByUsername}` : "Cuenta administradora no disponible"} · {environmentalFactorReasonLabels[factor.reviewReasonCode as keyof typeof environmentalFactorReasonLabels] ?? "decisión registrada"}</dd></div> : null}
                    </dl>

                    {factor.status === "pending_review" ? (
                      factor.canReview ? (
                        <div className="admin-environmental-factors__actions">
                          <form action={reviewEnvironmentalFactorAction}>
                            <input name="factorId" type="hidden" value={factor.id} />
                            <input name="decision" type="hidden" value="approve" />
                            <input name="reasonCode" type="hidden" value="methodology_reviewed" />
                            <input name="clientRequestId" type="hidden" value={randomUUID()} />
                            <button className="button button--primary" type="submit">Aprobar versión</button>
                          </form>
                          <form action={reviewEnvironmentalFactorAction} className="admin-environmental-factors__review-form">
                            <input name="factorId" type="hidden" value={factor.id} />
                            <input name="decision" type="hidden" value="reject" />
                            <input name="clientRequestId" type="hidden" value={randomUUID()} />
                            <label className="form-field"><span>Motivo</span><select name="reasonCode"><option value="source_unverified">Fuente no verificable</option><option value="methodology_incomplete">Metodología incompleta</option><option value="scope_not_applicable">Alcance no aplicable</option></select></label>
                            <button className="button button--secondary" type="submit">Rechazar versión</button>
                          </form>
                        </div>
                      ) : <p className="privacy-notice">No puedes revisar tu propia propuesta. Otra persona administradora debe resolverla.</p>
                    ) : null}

                    {factor.status === "active" ? (
                      <form action={reviewEnvironmentalFactorAction} className="admin-environmental-factors__retire-form">
                        <input name="factorId" type="hidden" value={factor.id} />
                        <input name="decision" type="hidden" value="retire" />
                        <input name="clientRequestId" type="hidden" value={randomUUID()} />
                        <label className="form-field"><span>Motivo de retiro</span><select name="reasonCode">{environmentalFactorRetirementReasons.map((reason) => <option key={reason} value={reason}>{environmentalFactorReasonLabels[reason]}</option>)}</select></label>
                        <button className="button button--secondary" type="submit">Retirar del conjunto vigente</button>
                      </form>
                    ) : null}
                  </article>
                ))}
              </div>
            ) : <p className="empty-state">Aún no hay factores registrados. Las métricas ambientales seguirán como no disponibles.</p>}
          </section>

          <section className="admin-dashboard-card" aria-labelledby="environmental-factor-history-title">
            <h2 id="environmental-factor-history-title">Historial de revisiones</h2>
            {catalog.recentEvents.length ? (
              <ol className="admin-category-config__history">
                {catalog.recentEvents.map((event) => (
                  <li key={event.eventId}>
                    <div><strong>{eventLabels[event.action]} · {event.categoryName} · versión {event.version}</strong><span>{event.actorUsername ? `@${event.actorUsername}` : "Cuenta administradora no disponible"}</span></div>
                    <time dateTime={event.createdAt}>{new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short", timeZone: platformTimeZone }).format(new Date(event.createdAt))}</time>
                    {event.reasonCode ? <p>Motivo: {environmentalFactorReasonLabels[event.reasonCode as keyof typeof environmentalFactorReasonLabels] ?? "registrado"}</p> : null}
                  </li>
                ))}
              </ol>
            ) : <p className="empty-state">Todavía no hay decisiones registradas.</p>}
          </section>
        </>
      )}
    </section>
  );
}
