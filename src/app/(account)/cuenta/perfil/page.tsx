import Link from "next/link";
import { redirect } from "next/navigation";
import { ProfileForm } from "@/features/auth/profile-form";
import { getCurrentIdentity } from "@/features/auth/dal";
import { getPublicAvatarUrl } from "@/features/auth/avatar";
import { getMyTransactionHistory } from "@/features/transactions/repository";

export const metadata = { title: "Editar perfil" };

export default async function EditProfilePage() {
  const identity = await getCurrentIdentity();
  if (!identity) redirect("/iniciar-sesion?next=/cuenta/perfil");
  const history = await getMyTransactionHistory(identity.userId);
  const recentTransactions = history.transactions.slice(0, 3);

  return (
    <section aria-labelledby="profile-title" className="account-card">
      <Link className="quiet-link" href="/cuenta">← Volver a mi cuenta</Link>
      <p className="eyebrow">Tu identidad pública</p>
      <h1 id="profile-title">Edita tu perfil.</h1>
      <p className="auth-card__intro">El correo, los datos de identidad y la información financiera no se muestran en este perfil.</p>
      <ProfileForm avatarUrl={await getPublicAvatarUrl(identity.profile.avatar_path)} profile={identity.profile} />
      <p className="public-profile-preview">Vista pública: <Link href={`/perfil/${identity.profile.username}`}>paradise/perfil/{identity.profile.username}</Link></p>
      <section aria-labelledby="profile-activity-title" className="profile-activity">
        <div className="profile-activity__heading">
          <div>
            <p className="eyebrow">Actividad privada</p>
            <h2 id="profile-activity-title">Compras y ventas recientes</h2>
          </div>
          <Link className="button button--secondary button--small" href="/cuenta/operaciones">Ver historial</Link>
        </div>
        {history.error ? <p className="field-error" role="alert">No se pudo cargar la actividad reciente.</p> : recentTransactions.length === 0 ? <p className="empty-state">Tus compras y ventas aparecerán aquí.</p> : (
          <ul className="transaction-history-list">
            {recentTransactions.map((transaction) => <li className="transaction-history-card" key={transaction.id}>
              <div>
                <p className="eyebrow">{transaction.isPurchase ? "Compra" : "Venta"}</p>
                <h3>{transaction.itemTitle}</h3>
              </div>
              <p>{new Intl.NumberFormat("es-MX", { style: "currency", currency: transaction.currency }).format(transaction.price_mxn_minor / 100)}</p>
            </li>)}
          </ul>
        )}
      </section>
    </section>
  );
}
