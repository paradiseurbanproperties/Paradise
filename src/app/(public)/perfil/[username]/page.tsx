import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { platformTimeZone } from "@/config/locale";
import { getCurrentIdentity, getPublicProfileByUsername } from "@/features/auth/dal";
import { getPublicAvatarUrl } from "@/features/auth/avatar";
import { reportTransactionReviewAction, respondToTransactionReviewAction } from "@/features/reviews/actions";
import { getPublicProfileReviews } from "@/features/reviews/repository";
import { reviewReportReasonCodes, reviewReportReasons } from "@/features/reviews/schemas";
import Link from "next/link";

type ProfilePageProps = {
  params: Promise<{ username: string }>;
  searchParams: Promise<{ resena?: string }>;
};

export async function generateMetadata({ params }: ProfilePageProps): Promise<Metadata> {
  const { username } = await params;
  if (!/^[a-z0-9_]{3,30}$/.test(username)) return { title: "Perfil no encontrado" };
  const profile = await getPublicProfileByUsername(username);
  return profile
    ? { title: `Perfil de ${profile.display_name}`, description: profile.bio || `Perfil público de ${profile.display_name} en Paradise.`, alternates: { canonical: `/perfil/${profile.username}` } }
    : { title: "Perfil no encontrado" };
}

export default async function PublicProfilePage({ params, searchParams }: ProfilePageProps) {
  const [{ username }, query] = await Promise.all([params, searchParams]);
  if (!/^[a-z0-9_]{3,30}$/.test(username)) notFound();
  const [profile, reviewData, identity] = await Promise.all([
    getPublicProfileByUsername(username),
    getPublicProfileReviews(username),
    getCurrentIdentity(),
  ]);
  if (!profile) notFound();

  const joined = new Intl.DateTimeFormat("es-MX", {
    dateStyle: "long",
    timeZone: platformTimeZone,
  }).format(new Date(profile.created_at));

  const sellerStats = reviewData.stats.find((item) => item.reviewed_as === "seller");
  const buyerStats = reviewData.stats.find((item) => item.reviewed_as === "buyer");
  const sellerTransactions = reviewData.transactionStats.find((item) => item.transaction_role === "seller");
  const buyerTransactions = reviewData.transactionStats.find((item) => item.transaction_role === "buyer");
  const isOwnProfile = identity?.profile.username === profile.username;
  const canReportReview = Boolean(identity && reviewData.canReport && !isOwnProfile);
  const reviewStatus = query.resena;
  const avatarUrl = await getPublicAvatarUrl(profile.avatar_path);

  return (
    <main className="container public-profile" id="contenido">
      <div className="public-profile__content">
        <section aria-labelledby="profile-title" className="profile-card">
          <div aria-hidden="true" className="profile-avatar">
            {avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- Public avatar is served from Supabase Storage.
              <img alt="" height="80" src={avatarUrl} width="80" />
            ) : profile.display_name.trim().slice(0, 1).toLocaleUpperCase("es-MX")}
          </div>
          <p className="eyebrow">Comunidad Paradise</p>
          <h1 id="profile-title">{profile.display_name}</h1>
          <p className="profile-username">@{profile.username}</p>
          {profile.bio ? <p className="profile-bio">{profile.bio}</p> : null}
          {profile.municipality ? <p className="profile-location">{profile.municipality}</p> : null}
          <p className="profile-joined">En Paradise desde {joined}</p>
          <div aria-label="Reputación comercial" className="profile-review-stats">
            <div><strong>{sellerStats?.average_rating?.toFixed(2) ?? "—"}</strong><span>Vendedor · {sellerTransactions?.completed_transaction_count ?? 0} ventas internas completadas · {sellerStats?.review_count ?? 0} opiniones</span></div>
            <div><strong>{buyerStats?.average_rating?.toFixed(2) ?? "—"}</strong><span>Comprador · {buyerTransactions?.completed_transaction_count ?? 0} compras internas completadas · {buyerStats?.review_count ?? 0} opiniones</span></div>
          </div>
        </section>

        <section aria-labelledby="profile-reviews-title" className="profile-reviews">
          <header className="profile-reviews__header">
            <div><p className="eyebrow">Reputación verificable</p><h2 id="profile-reviews-title">Opiniones de la comunidad</h2></div>
            {reviewData.reviews.length ? <p>{reviewData.reviews.length} recientes</p> : null}
          </header>
          {reviewStatus === "respuesta-guardada" ? <p className="form-feedback form-feedback--success" role="status">Tu respuesta quedó publicada.</p> : null}
          {reviewStatus === "reporte-enviado" ? <p className="form-feedback form-feedback--success" role="status">El reporte quedó registrado para revisión.</p> : null}
          {reviewStatus === "reporte-duplicado" ? <p className="form-feedback" role="status">Ya existe un reporte abierto de esta opinión.</p> : null}
          {reviewStatus === "reporte-limite" ? <p className="form-feedback" role="status">Se alcanzó el límite temporal de reportes.</p> : null}
          {reviewStatus === "respuesta-cerrada" || reviewStatus === "no-disponible" ? <p className="privacy-notice" role="status">La opinión o el reporte ya no están disponibles para esta acción.</p> : null}
          {reviewStatus === "respuesta-invalida" || reviewStatus === "reporte-invalido" || reviewStatus === "error" ? <p className="field-error" role="alert">No se pudo completar la acción. Revisa los datos y los permisos de tu cuenta.</p> : null}
          {reviewData.error ? <p className="privacy-notice" role="status">No se pudo cargar la reputación en este momento.</p> : null}
          {!reviewData.error && reviewData.reviews.length === 0 ? <p className="empty-state">Este perfil todavía no tiene opiniones públicas de transacciones completadas.</p> : null}
          <ol className="profile-review-list">
            {reviewData.reviews.map((review) => (
              <li className="profile-review-card" key={review.id}>
                <header className="profile-review-card__header">
                  <div>
                    <Link href={`/perfil/${review.reviewer_username}`}>{review.reviewer_display_name} (@{review.reviewer_username})</Link>
                    <p className="field-hint">Opinó como {review.reviewer_role === "buyer" ? "comprador" : "vendedor"} · {review.reviewed_as === "seller" ? "calificación como vendedor" : "calificación como comprador"}</p>
                  </div>
                  <span aria-label={`${review.rating} de 5 estrellas`} className="review-card__rating">{"★".repeat(review.rating)}{"☆".repeat(5 - review.rating)}</span>
                </header>
                <p className="profile-review-card__comment">{review.comment}</p>
                <time dateTime={review.created_at}>{new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeZone: platformTimeZone }).format(new Date(review.created_at))}</time>
                {review.response ? <div className="review-response"><strong>Respuesta de @{profile.username}</strong><p>{review.response}</p></div> : null}
                {isOwnProfile && !review.response ? (
                  <form action={respondToTransactionReviewAction} className="auth-form profile-review-response-form">
                    <input name="reviewId" type="hidden" value={review.id} />
                    <input name="username" type="hidden" value={profile.username} />
                    <label className="form-field" htmlFor={`profile-review-response-${review.id}`}>
                      <span>Tu respuesta pública (5 a 500 caracteres)</span>
                      <textarea id={`profile-review-response-${review.id}`} maxLength={500} minLength={5} name="response" required rows={3} />
                    </label>
                    <button className="button button--secondary button--small" type="submit">Responder una vez</button>
                  </form>
                ) : null}
                {canReportReview ? (
                  <details className="profile-review-report">
                    <summary>Reportar opinión</summary>
                    <form action={reportTransactionReviewAction} className="auth-form">
                      <input name="reviewId" type="hidden" value={review.id} />
                      <input name="username" type="hidden" value={profile.username} />
                      <label className="form-field" htmlFor={`profile-review-reason-${review.id}`}>
                        <span>Motivo</span>
                        <select defaultValue={reviewReportReasonCodes[0]} id={`profile-review-reason-${review.id}`} name="reasonCode">
                          {reviewReportReasonCodes.map((reason) => <option key={reason} value={reason}>{reviewReportReasons[reason]}</option>)}
                        </select>
                      </label>
                      <label className="form-field" htmlFor={`profile-review-details-${review.id}`}>
                        <span>Detalles (opcional; “Otro” requiere 20 caracteres)</span>
                        <textarea id={`profile-review-details-${review.id}`} maxLength={1000} name="details" rows={2} />
                      </label>
                      <button className="button button--secondary button--small" type="submit">Enviar reporte</button>
                    </form>
                  </details>
                ) : null}
              </li>
            ))}
          </ol>
        </section>
      </div>
    </main>
  );
}
