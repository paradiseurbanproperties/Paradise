import { randomUUID } from "node:crypto";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { getCurrentIdentity } from "@/features/auth/dal";
import { canCurrentUserSendMessages } from "@/features/messaging/repository";
import { getPublicMarketplaceListing } from "@/features/search/repository";
import { confirmProtectedPurchaseAction } from "@/features/payments/actions";
import { formatMxn } from "@/features/search/presentation";

export const metadata = { title: "Compra protegida", robots: { index: false, follow: false } };

export default async function ProtectedCheckoutPage({ params }: { params: Promise<{ listingId: string }> }) {
  const { listingId } = await params;
  const parsedId = z.uuid().safeParse(listingId);
  if (!parsedId.success) notFound();

  const identity = await getCurrentIdentity();
  if (!identity) redirect(`/iniciar-sesion?next=${encodeURIComponent(`/cuenta/checkout/${parsedId.data}`)}`);
  const [listing, eligible] = await Promise.all([
    getPublicMarketplaceListing(parsedId.data),
    canCurrentUserSendMessages(identity.userId),
  ]);
  if (!listing) notFound();

  const isOwnListing = identity.profile.username === listing.seller_username;
  if (isOwnListing) {
    return <section className="account-card protected-checkout" aria-labelledby="checkout-title">
      <Link className="quiet-link" href={`/publicaciones/${listing.id}`}>← Volver al artículo</Link>
      <h1 id="checkout-title">No puedes comprar tu publicación</h1>
    </section>;
  }

  if (!eligible) {
    return <section className="account-card protected-checkout" aria-labelledby="checkout-title">
      <Link className="quiet-link" href={`/publicaciones/${listing.id}`}>← Volver al artículo</Link>
      <h1 id="checkout-title">Completa la verificación para comprar</h1>
      <p className="auth-card__intro">La compra protegida requiere una cuenta activa, correo confirmado e identidad aprobada.</p>
      <Link className="button button--primary" href="/cuenta/verificacion">Revisar verificación</Link>
    </section>;
  }

  return (
    <section className="account-card protected-checkout" aria-labelledby="checkout-title">
      <Link className="quiet-link" href={`/publicaciones/${listing.id}`}>← Volver al artículo</Link>
      <p className="eyebrow">Compra protegida</p>
      <h1 id="checkout-title">Confirma tu compra</h1>
      <div className="protected-checkout__item">
        {listing.images[0]?.signedUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- Signed Supabase listing image reused from the marketplace.
          <img src={listing.images[0].signedUrl} alt="" width={96} height={96} />
        ) : null}
        <div>
          <h2>{listing.title}</h2>
          <p>{formatMxn(listing.price_mxn_minor)}</p>
        </div>
      </div>
      <dl className="protected-checkout__details">
        <div><dt>Método de pago</dt><dd>Pago protegido Paradise</dd></div>
        <div><dt>Total</dt><dd>{formatMxn(listing.price_mxn_minor)}</dd></div>
      </dl>
      <p className="privacy-notice">Paradise no realiza cargos ni transferencias. Este proceso solo registra la operación y sus estados. No ingreses datos bancarios.</p>
      <form action={confirmProtectedPurchaseAction}>
        <input name="listingId" type="hidden" value={listing.id} />
        <input name="expectedPriceMxnMinor" type="hidden" value={listing.price_mxn_minor} />
        <input name="clientRequestId" type="hidden" value={randomUUID()} />
        <button className="button button--primary button--large" type="submit">Confirmar compra protegida</button>
      </form>
    </section>
  );
}
