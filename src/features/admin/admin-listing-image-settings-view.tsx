import Link from "next/link";
import { platformTimeZone } from "@/config/locale";
import { saveAdminListingImageLimitAction } from "@/features/admin/admin-listing-image-settings-actions";
import type { AdminListingImageSettings } from "@/features/admin/admin-listing-image-settings-schema";

const changeMessages: Record<string, { kind: "success" | "error"; text: string }> = {
  saved: { kind: "success", text: "Guardamos el límite y registramos el cambio." },
  unchanged: { kind: "success", text: "El límite ya tenía ese valor; no se creó otra versión." },
  invalid: { kind: "error", text: "Elige un número entero entre 1 y 10." },
  forbidden: { kind: "error", text: "Se requiere una sesión de administrador global con MFA AAL2." },
  error: { kind: "error", text: "No pudimos guardar el límite. La base de datos no confirmó el cambio." },
};

export function AdminListingImageSettingsView({
  change,
  configuration,
  failed,
  createRequestId,
}: {
  change: string;
  configuration: AdminListingImageSettings | null;
  failed: boolean;
  createRequestId: string;
}) {
  const notice = changeMessages[change];

  return (
    <section className="admin-platform-settings" aria-labelledby="admin-listing-image-settings-title">
      <header className="admin-dashboard__header">
        <div>
          <p className="eyebrow">Administración · MFA AAL2</p>
          <h1 id="admin-listing-image-settings-title">Límites de publicaciones.</h1>
          <p className="admin-dashboard__intro">Configura cuántas fotografías puede añadir cada publicación. La base de datos aplica el límite y registra cada cambio.</p>
        </div>
      </header>

      <nav aria-label="Configuración de Paradise" className="admin-platform-settings__nav">
        <Link className="quiet-link" href="/admin/configuracion/general">Identidad general</Link>
        <Link className="quiet-link" href="/admin/configuracion">Categorías</Link>
        <Link aria-current="page" className="quiet-link" href="/admin/configuracion/publicaciones">Límites de publicaciones</Link>
      </nav>

      {notice ? <p className={notice.kind === "success" ? "form-feedback form-feedback--success" : "form-feedback form-feedback--error"} role={notice.kind === "success" ? "status" : "alert"}>{notice.text}</p> : null}
      {failed || !configuration ? (
        <p className="privacy-notice" role="alert">No se pudo cargar la configuración de publicaciones de forma segura.</p>
      ) : (
        <>
          <section className="admin-dashboard-card" aria-labelledby="admin-listing-image-settings-form-title">
            <h2 id="admin-listing-image-settings-form-title">Fotografías por publicación</h2>
            <p>El valor se aplica de inmediato a las nuevas cargas. Las fotografías que ya existen se conservan; si una publicación supera el nuevo límite, se pueden eliminar fotos antes de añadir otras. El máximo técnico es 10.</p>
            <form action={saveAdminListingImageLimitAction} className="admin-platform-settings__form">
              <input name="clientRequestId" type="hidden" value={createRequestId} />
              <label className="form-field" htmlFor="maxListingImages">
                <span>Máximo de fotografías</span>
                <input autoComplete="off" id="maxListingImages" inputMode="numeric" max={10} min={1} name="maxListingImages" required type="number" defaultValue={configuration.settings.maxListingImages} />
                <small>Ingresa un número entero entre 1 y 10.</small>
              </label>
              <div className="admin-platform-settings__submit">
                <button className="button button--primary" type="submit">Guardar límite</button>
                <small>Última actualización: {new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short", timeZone: platformTimeZone }).format(new Date(configuration.settings.updatedAt))}</small>
              </div>
            </form>
          </section>

          <section className="admin-dashboard-card admin-platform-settings__history" aria-labelledby="admin-listing-image-settings-history-title">
            <h2 id="admin-listing-image-settings-history-title">Historial reciente</h2>
            {configuration.recentChanges.length ? (
              <ol>
                {configuration.recentChanges.map((event) => (
                  <li key={event.eventId}>
                    <div><strong>{event.actorUsername ? `@${event.actorUsername}` : "Cuenta administradora no disponible"}</strong><time dateTime={event.changedAt}>{new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short", timeZone: platformTimeZone }).format(new Date(event.changedAt))}</time></div>
                    <p>Antes: {event.previousMaxListingImages} fotos</p>
                    <p>Después: {event.newMaxListingImages} fotos</p>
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
