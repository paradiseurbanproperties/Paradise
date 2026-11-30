import Link from "next/link";
import { platformTimeZone } from "@/config/locale";
import { savePlatformIdentityAction } from "@/features/admin/platform-identity-actions";
import type { AdminPlatformIdentity } from "@/features/admin/platform-identity-schema";

const changeMessages: Record<string, { kind: "success" | "error"; text: string }> = {
  saved: { kind: "success", text: "Guardamos la identidad pública y registramos el cambio." },
  unchanged: { kind: "success", text: "La identidad ya tenía esos valores; no se creó otra versión." },
  invalid: { kind: "error", text: "Revisa el nombre, eslogan y correo de contacto." },
  forbidden: { kind: "error", text: "Se requiere una sesión de administrador global con MFA AAL2." },
  error: { kind: "error", text: "No pudimos guardar la identidad. La base de datos no confirmó el cambio." },
};

function valuesSummary(value: AdminPlatformIdentity["recentChanges"][number]["newValues"]) {
  return `${value.siteName} · ${value.tagline} · ${value.supportEmail ?? "sin correo público"}`;
}

export function AdminPlatformIdentityView({
  change,
  configuration,
  failed,
  createRequestId,
}: {
  change: string;
  configuration: AdminPlatformIdentity | null;
  failed: boolean;
  createRequestId: string;
}) {
  const notice = changeMessages[change];

  return (
    <section className="admin-platform-settings" aria-labelledby="admin-platform-settings-title">
      <header className="admin-dashboard__header">
        <div>
          <p className="eyebrow">Administración · MFA AAL2</p>
          <h1 id="admin-platform-settings-title">Identidad pública.</h1>
          <p className="admin-dashboard__intro">El nombre, eslogan y correo oficial se muestran en las páginas públicas. Cada modificación queda versionada.</p>
        </div>
      </header>

      <nav aria-label="Configuración de Paradise" className="admin-platform-settings__nav">
        <Link aria-current="page" className="quiet-link" href="/admin/configuracion/general">Identidad general</Link>
        <Link className="quiet-link" href="/admin/configuracion">Categorías</Link>
        <Link className="quiet-link" href="/admin/configuracion/publicaciones">Límites de publicaciones</Link>
      </nav>

      {notice ? <p className={notice.kind === "success" ? "form-feedback form-feedback--success" : "form-feedback form-feedback--error"} role={notice.kind === "success" ? "status" : "alert"}>{notice.text}</p> : null}
      {failed || !configuration ? (
        <p className="privacy-notice" role="alert">No se pudo cargar la identidad administrativa de forma segura.</p>
      ) : (
        <>
          <section className="admin-dashboard-card" aria-labelledby="admin-platform-settings-form-title">
            <h2 id="admin-platform-settings-form-title">Información visible</h2>
            <p>El correo indicado será público y podrá recibir solicitudes. Usa una dirección oficial; déjalo vacío mientras no exista un canal aprobado.</p>
            <form action={savePlatformIdentityAction} className="admin-platform-settings__form">
              <input name="clientRequestId" type="hidden" value={createRequestId} />
              <label className="form-field">
                <span>Nombre de la plataforma</span>
                <input autoComplete="organization" maxLength={60} name="siteName" required defaultValue={configuration.settings.siteName} />
              </label>
              <label className="form-field">
                <span>Eslogan</span>
                <input maxLength={140} name="tagline" required defaultValue={configuration.settings.tagline} />
              </label>
              <label className="form-field">
                <span>Correo oficial de contacto</span>
                <input autoComplete="email" maxLength={254} name="supportEmail" type="email" defaultValue={configuration.settings.supportEmail ?? ""} />
                <small>Se publica en el pie del sitio. No uses un correo personal.</small>
              </label>
              <div className="admin-platform-settings__submit">
                <button className="button button--primary" type="submit">Guardar identidad</button>
                <small>Última actualización: {new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short", timeZone: platformTimeZone }).format(new Date(configuration.settings.updatedAt))}</small>
              </div>
            </form>
          </section>

          <section className="admin-dashboard-card admin-platform-settings__history" aria-labelledby="admin-platform-settings-history-title">
            <h2 id="admin-platform-settings-history-title">Historial reciente</h2>
            {configuration.recentChanges.length ? (
              <ol>
                {configuration.recentChanges.map((event) => (
                  <li key={event.eventId}>
                    <div><strong>{event.actorUsername ? `@${event.actorUsername}` : "Cuenta administradora no disponible"}</strong><time dateTime={event.changedAt}>{new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short", timeZone: platformTimeZone }).format(new Date(event.changedAt))}</time></div>
                    <p>Antes: {valuesSummary(event.previousValues)}</p>
                    <p>Después: {valuesSummary(event.newValues)}</p>
                  </li>
                ))}
              </ol>
            ) : <p className="empty-state">Todavía no hay cambios registrados.</p>}
          </section>
        </>
      )}
    </section>
  );
}
