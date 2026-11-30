import { randomUUID } from "node:crypto";
import Link from "next/link";
import { platformTimeZone } from "@/config/locale";
import { saveAdminCategoryAction } from "@/features/admin/admin-category-actions";
import type { AdminCategoryConfiguration } from "@/features/admin/admin-category-schema";

const changeMessages: Record<string, { kind: "success" | "error"; text: string }> = {
  saved: { kind: "success", text: "Guardamos la categoría y registramos el cambio." },
  unchanged: { kind: "success", text: "La categoría ya tenía esos valores; la solicitud quedó idempotente." },
  invalid: { kind: "error", text: "Revisa los campos: nombre, slug, descripción y orden deben cumplir los límites indicados." },
  duplicate: { kind: "error", text: "Ese slug ya pertenece a otra categoría." },
  in_use: { kind: "error", text: "No se puede desactivar una categoría con publicaciones activas, en revisión o reservadas." },
  limit: { kind: "error", text: "El catálogo alcanzó el máximo de 100 categorías." },
  missing: { kind: "error", text: "La categoría ya no existe. Actualiza la página y vuelve a intentar." },
  forbidden: { kind: "error", text: "Se requiere una sesión de administrador global con MFA AAL2." },
  error: { kind: "error", text: "No pudimos guardar la categoría. La base de datos no confirmó el cambio." },
};

const actionLabels = {
  created: "Categoría creada",
  updated: "Categoría editada",
  activated: "Categoría activada",
  deactivated: "Categoría desactivada",
} as const;

function compactValues(value: NonNullable<AdminCategoryConfiguration["recentChanges"][number]["newValues"]>) {
  return `${value.name} · ${value.slug} · ${value.isActive ? "activa" : "inactiva"} · orden ${value.sortOrder}`;
}

export function AdminCategoryConfigurationView({
  change,
  configuration,
  failed,
  createRequestId,
}: {
  change: string;
  configuration: AdminCategoryConfiguration | null;
  failed: boolean;
  createRequestId: string;
}) {
  const notice = changeMessages[change];

  return (
    <section className="admin-category-config" aria-labelledby="admin-category-config-title">
      <header className="admin-dashboard__header">
        <div>
          <p className="eyebrow">Administración · MFA AAL2</p>
          <h1 id="admin-category-config-title">Configuración del catálogo.</h1>
          <p className="admin-dashboard__intro">Administra el nombre, slug, descripción y orden de las categorías. Los cambios se reflejan en el catálogo activo y quedan en una bitácora inmutable.</p>
        </div>
      </header>

      <nav aria-label="Configuración de Paradise" className="admin-platform-settings__nav">
        <Link className="quiet-link" href="/admin/configuracion/general">Identidad general</Link>
        <Link aria-current="page" className="quiet-link" href="/admin/configuracion">Categorías</Link>
        <Link className="quiet-link" href="/admin/configuracion/publicaciones">Límites de publicaciones</Link>
      </nav>

      {notice ? <p className={notice.kind === "success" ? "form-feedback form-feedback--success" : "form-feedback form-feedback--error"} role={notice.kind === "success" ? "status" : "alert"}>{notice.text}</p> : null}
      {failed || !configuration ? (
        <p className="privacy-notice" role="alert">No se pudo cargar la configuración del catálogo de forma segura.</p>
      ) : (
        <>
          <p className="admin-users__count" role="status">{configuration.categories.length} de 100 categorías · no hay opción para eliminar registros que puedan estar ligados a ventas</p>

          <section className="admin-dashboard-card" aria-labelledby="admin-category-create-title">
            <h2 id="admin-category-create-title">Agregar categoría</h2>
            <p>Las categorías nuevas son públicas al crearse. No agregues categorías duplicadas: el slug debe ser único y se usa en filtros del catálogo.</p>
            <CategoryForm createRequestId={createRequestId} />
          </section>

          <section className="admin-dashboard__section" aria-labelledby="admin-category-list-title">
            <h2 id="admin-category-list-title">Categorías existentes</h2>
            {configuration.categories.length ? (
              <div className="admin-category-config__list">
                {configuration.categories.map((category) => (
                  <article className="admin-dashboard-card admin-category-config__item" key={category.id}>
                    <div className="admin-category-config__item-heading">
                      <div>
                        <p className="eyebrow">{category.isActive ? "Visible en el catálogo" : "Inactiva"}</p>
                        <h3>{category.name}</h3>
                      </div>
                      <span>{category.inUseListingCount} publicaciones activas, en revisión o reservadas</span>
                    </div>
                    <CategoryForm category={category} createRequestId={randomUUID()} />
                  </article>
                ))}
              </div>
            ) : <p className="empty-state">No hay categorías registradas.</p>}
          </section>

          <section className="admin-dashboard-card" aria-labelledby="admin-category-history-title">
            <h2 id="admin-category-history-title">Cambios recientes</h2>
            {configuration.recentChanges.length ? (
              <ol className="admin-category-config__history">
                {configuration.recentChanges.map((event) => (
                  <li key={event.eventId}>
                    <div><strong>{actionLabels[event.action]} · {event.categoryName}</strong><span>{event.actorUsername ? `@${event.actorUsername}` : "Cuenta administradora no disponible"}</span></div>
                    <time dateTime={event.createdAt}>{new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short", timeZone: platformTimeZone }).format(new Date(event.createdAt))}</time>
                    {event.previousValues ? <p>Antes: {compactValues(event.previousValues)}</p> : null}
                    <p>Después: {compactValues(event.newValues)}</p>
                  </li>
                ))}
              </ol>
            ) : <p className="empty-state">Todavía no hay cambios administrativos de categorías.</p>}
          </section>
        </>
      )}
    </section>
  );
}

function CategoryForm({
  category,
  createRequestId,
}: {
  category?: AdminCategoryConfiguration["categories"][number];
  createRequestId: string;
}) {
  const lockedActive = Boolean(category?.isActive && category.inUseListingCount !== "0");

  return (
    <form action={saveAdminCategoryAction} className="admin-category-config__form">
      <input name="categoryId" type="hidden" value={category?.id ?? ""} />
      <input name="clientRequestId" type="hidden" value={createRequestId} />
      <label className="form-field"><span>Nombre</span><input autoComplete="off" maxLength={80} name="name" required defaultValue={category?.name ?? ""} /></label>
      <label className="form-field"><span>Slug</span><input autoComplete="off" maxLength={80} name="slug" pattern="[a-z0-9]+(-[a-z0-9]+)*" required defaultValue={category?.slug ?? ""} /><small>Solo letras minúsculas, números y guiones.</small></label>
      <label className="form-field admin-category-config__description"><span>Descripción</span><textarea maxLength={500} name="description" rows={2} defaultValue={category?.description ?? ""} /></label>
      <label className="form-field"><span>Orden de presentación</span><input inputMode="numeric" max={32767} min={0} name="sortOrder" required type="number" defaultValue={category?.sortOrder ?? 0} /></label>
      <label className="form-field"><span>Estado</span><select name="isActive" defaultValue={category?.isActive === false ? "false" : "true"} disabled={lockedActive}><option value="true">Activa</option><option value="false">Inactiva</option></select>{lockedActive ? <><input name="isActive" type="hidden" value="true" /><small>Desactivar requiere resolver primero esas publicaciones.</small></> : null}</label>
      <div className="admin-category-config__submit"><button className="button button--primary" type="submit">{category ? "Guardar cambios" : "Agregar categoría"}</button></div>
    </form>
  );
}
