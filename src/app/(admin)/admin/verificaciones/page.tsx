import { notFound } from "next/navigation";
import { platformTimeZone } from "@/config/locale";
import { reviewIdentityVerificationAction } from "@/features/verification/actions";
import { isIdentityDemoEnabled } from "@/features/verification/demo-file";
import { getAdminAal2Context, hasAdminPermission } from "@/features/admin/authorization";

export const metadata = { title: "Revisión de demostraciones" };

const reasonLabels: Record<string, string> = {
  demo_fixture_reviewed: "Archivo ficticio revisado",
  image_unreadable: "La imagen no se puede leer",
  missing_information: "Falta información para la demostración",
  inconsistent_demo: "La muestra no coincide con la demostración",
  other: "Otro motivo de prueba",
};

export default async function VerificationQueuePage({
  searchParams,
}: {
  searchParams: Promise<{ review?: string; purge?: string }>;
}) {
  if (!isIdentityDemoEnabled()) notFound();

  const query = await searchParams;
  const context = await getAdminAal2Context();
  if (!context.user || !hasAdminPermission(context, "verification") || !context.isAal2) notFound();
  const { supabase } = context;
  const { data: requests, error } = await supabase
    .from("verification_requests")
    .select("id, user_id, status, is_demo, created_at")
    .eq("status", "pending_review")
    .order("created_at", { ascending: true })
    .limit(50);

  const userIds = [...new Set((requests ?? []).map((request) => request.user_id))];
  const { data: profiles } = userIds.length
    ? await supabase.from("profiles").select("id, username, display_name").in("id", userIds)
    : { data: [] };
  const profileById = new Map((profiles ?? []).map((profile) => [profile.id, profile]));

  return (
    <section className="admin-verifications" aria-labelledby="verification-queue-title">
      <p className="eyebrow">Operación académica</p>
      <h1 id="verification-queue-title">Revisión de archivos ficticios.</h1>
      <p className="auth-card__intro">Cada imagen solo demuestra el flujo técnico. Una aprobación local no verifica a una persona ni habilita operaciones comerciales.</p>
      {query.review === "saved" && query.purge !== "pending" && <p className="form-feedback form-feedback--success" role="status">La decisión quedó registrada y el archivo se eliminó.</p>}
      {query.purge === "pending" && <p className="privacy-notice" role="status">La decisión quedó registrada. La eliminación inmediata del archivo no terminó; la tarea de retención volverá a intentarlo.</p>}
      {query.review && query.review !== "saved" && <p className="field-error" role="alert">No se pudo guardar la decisión. Actualiza la cola y vuelve a intentarlo.</p>}
      {error && <p className="field-error" role="alert">No se pudo cargar la cola de revisión.</p>}
      {!error && (!requests || requests.length === 0) && <p className="empty-state">No hay solicitudes pendientes.</p>}
      <div className="verification-queue">
        {(requests ?? []).map((request) => {
          const profile = profileById.get(request.user_id);
          return (
            <article className="verification-card" key={request.id}>
              <div>
                <p className="eyebrow">Solicitud ficticia</p>
                <h2>{profile?.display_name ?? "Perfil disponible"}</h2>
                {profile?.username && <p className="field-hint">@{profile.username}</p>}
                <p className="field-hint">Recibida: {new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short", timeZone: platformTimeZone }).format(new Date(request.created_at))}</p>
              </div>
              {/* La ruta autenticada sirve solo JPEG saneados y no permite caché. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                className="verification-preview"
                src={`/api/admin/verificaciones/${request.id}/documento`}
                width={960}
                height={600}
                alt="Imagen ficticia de Paradise marcada FICTICIO y NO VÁLIDA"
              />
              <form action={reviewIdentityVerificationAction} className="auth-form verification-review-form">
                <input name="requestId" type="hidden" value={request.id} />
                <label className="form-field" htmlFor={`decision-${request.id}`}>
                  <span>Decisión</span>
                  <select defaultValue="approved" id={`decision-${request.id}`} name="decision">
                    <option value="approved">Aprobar demostración</option>
                    <option value="resubmission_required">Solicitar otro archivo ficticio</option>
                    <option value="rejected">Rechazar demostración</option>
                  </select>
                </label>
                <label className="form-field" htmlFor={`reason-${request.id}`}>
                  <span>Motivo</span>
                  <select defaultValue="demo_fixture_reviewed" id={`reason-${request.id}`} name="reasonCode">
                    {Object.entries(reasonLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </label>
                <button className="button button--primary" type="submit">Guardar decisión</button>
              </form>
            </article>
          );
        })}
      </div>
    </section>
  );
}
