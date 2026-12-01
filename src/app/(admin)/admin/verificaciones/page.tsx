import { notFound } from "next/navigation";
import { platformTimeZone } from "@/config/locale";
import { reviewIdentityVerificationAction } from "@/features/verification/actions";
import { isIdentityDemoEnabled } from "@/features/verification/demo-file";
import { isRealIdentityVerificationEnabled } from "@/features/verification/real-mode";
import { getAdminAal2Context, hasAdminPermission } from "@/features/admin/authorization";

export const metadata = { title: "Revisión de identidad" };

const reasonLabels: Record<string, string> = {
  demo_fixture_reviewed: "Archivo ficticio revisado",
  image_unreadable: "La imagen no se puede leer",
  missing_information: "Falta información para la demostración",
  inconsistent_demo: "La muestra no coincide con la demostración",
  other: "Otro motivo de prueba",
  document_matches: "Datos coinciden con el documento",
  details_mismatch: "Los datos no coinciden",
  document_expired: "Documento vencido o no aceptable",
};

export default async function VerificationQueuePage({
  searchParams,
}: {
  searchParams: Promise<{ review?: string; purge?: string }>;
}) {
  const realMode = isRealIdentityVerificationEnabled();
  if (!realMode && !isIdentityDemoEnabled()) notFound();

  const query = await searchParams;
  const context = await getAdminAal2Context();
  if (!context.user || !hasAdminPermission(context, "verification") || !context.isAal2) notFound();
  const { supabase } = context;
  const { data: requests, error } = await supabase
    .from("verification_requests")
    .select("id, user_id, status, is_demo, created_at")
    .eq("status", "pending_review")
    .eq("is_demo", !realMode)
    .order("created_at", { ascending: true })
    .limit(10);

  const detailResults = realMode && requests?.length
    ? await Promise.all(requests.map((request) => supabase.rpc("read_identity_verification_details", { p_request_id: request.id })))
    : [];
  const detailsByRequest = new Map((requests ?? []).map((request, index) => [request.id, detailResults[index]?.data?.[0] ?? null]));

  const userIds = [...new Set((requests ?? []).map((request) => request.user_id))];
  const { data: profiles } = userIds.length
    ? await supabase.from("profiles").select("id, username, display_name").in("id", userIds)
    : { data: [] };
  const profileById = new Map((profiles ?? []).map((profile) => [profile.id, profile]));

  return (
    <section className="admin-verifications" aria-labelledby="verification-queue-title">
      <p className="eyebrow">Acceso restringido · admin + MFA</p>
      <h1 id="verification-queue-title">{realMode ? "Revisión de identidad." : "Revisión de archivos ficticios."}</h1>
      <p className="auth-card__intro">{realMode ? "Compara los datos capturados con la imagen. El acceso a datos e imagen queda auditado; la eliminación se programa al cumplirse 24 horas de la decisión y corre en ciclos horarios." : "Cada imagen solo demuestra el flujo técnico. Una aprobación local no verifica a una persona ni habilita operaciones comerciales."}</p>
      {query.review === "saved" && query.purge === "scheduled" && <p className="form-feedback form-feedback--success" role="status">La decisión quedó registrada. La eliminación de los datos y la imagen se ejecutará en el ciclo horario que corresponda después de las 24 horas.</p>}
      {query.review === "saved" && !query.purge && <p className="form-feedback form-feedback--success" role="status">La decisión quedó registrada y el archivo ficticio se eliminó.</p>}
      {query.purge === "pending" && <p className="privacy-notice" role="status">La decisión quedó registrada. La eliminación inmediata del archivo no terminó; la tarea de retención volverá a intentarlo.</p>}
      {query.review && query.review !== "saved" && <p className="field-error" role="alert">No se pudo guardar la decisión. Actualiza la cola y vuelve a intentarlo.</p>}
      {error && <p className="field-error" role="alert">No se pudo cargar la cola de revisión.</p>}
      {!error && (!requests || requests.length === 0) && <p className="empty-state">No hay solicitudes pendientes.</p>}
      <div className="verification-queue">
        {(requests ?? []).map((request) => {
          const profile = profileById.get(request.user_id);
          const detail = detailsByRequest.get(request.id);
          const isSelfReview = realMode && request.user_id === context.user.id;
          return (
            <article className="verification-card" key={request.id}>
              <div>
                <p className="eyebrow">{realMode ? "Solicitud de identidad" : "Solicitud ficticia"}</p>
                <h2>{detail?.full_name ?? profile?.display_name ?? "Perfil disponible"}</h2>
                {profile?.username && <p className="field-hint">@{profile.username}</p>}
                {realMode && detail && <dl className="verification-details">
                  <div><dt>Fecha de nacimiento</dt><dd>{new Intl.DateTimeFormat("es-MX", { dateStyle: "long", timeZone: platformTimeZone }).format(new Date(`${detail.date_of_birth}T12:00:00Z`))}</dd></div>
                  <div><dt>Domicilio declarado</dt><dd>{detail.residential_address}</dd></div>
                </dl>}
                {isSelfReview && <p className="field-error" role="status">Esta solicitud pertenece a tu cuenta. Por seguridad, no puedes revisar sus datos ni su documento ni decidir sobre ella. Otro revisor con permiso de verificación y MFA debe hacerlo.</p>}
                {realMode && !isSelfReview && !detail && <p className="field-error" role="status">Los datos privados no están disponibles; no decidas hasta poder revisarlos. Actualiza la cola o solicita ayuda técnica.</p>}
                <p className="field-hint">Recibida: {new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short", timeZone: platformTimeZone }).format(new Date(request.created_at))}</p>
              </div>
              {isSelfReview ? (
                <div className="verification-preview verification-preview--unavailable" role="status">El documento solo puede verlo otro revisor autorizado.</div>
              ) : (
                <>
                  {/* La ruta autenticada sirve solo JPEG saneados y no permite caché. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    className="verification-preview"
                    src={`/api/admin/verificaciones/${request.id}/documento`}
                    width={960}
                    height={600}
                    alt={realMode ? "Imagen privada del documento enviado para verificación de identidad" : "Imagen ficticia de Paradise marcada FICTICIO y NO VÁLIDA"}
                  />
                </>
              )}
              {!isSelfReview && (
                <form action={reviewIdentityVerificationAction} className="auth-form verification-review-form">
                  <input name="requestId" type="hidden" value={request.id} />
                  <label className="form-field" htmlFor={`decision-${request.id}`}>
                    <span>Decisión</span>
                    <select defaultValue="approved" id={`decision-${request.id}`} name="decision">
                      <option value="approved">{realMode ? "Aprobar identidad" : "Aprobar demostración"}</option>
                      <option value="resubmission_required">{realMode ? "Solicitar nueva documentación" : "Solicitar otro archivo ficticio"}</option>
                      <option value="rejected">{realMode ? "Rechazar identidad" : "Rechazar demostración"}</option>
                    </select>
                  </label>
                  <label className="form-field" htmlFor={`reason-${request.id}`}>
                    <span>Motivo</span>
                    <select defaultValue={realMode ? "document_matches" : "demo_fixture_reviewed"} id={`reason-${request.id}`} name="reasonCode">
                      {Object.entries(reasonLabels).filter(([value]) => realMode ? !value.startsWith("demo_") && value !== "inconsistent_demo" : value.startsWith("demo_") || value === "inconsistent_demo").map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                  </label>
                  <button className="button button--primary" disabled={realMode && !detail} type="submit">{realMode && !detail ? "Datos no disponibles" : "Guardar decisión"}</button>
                </form>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
