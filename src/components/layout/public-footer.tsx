import Link from "next/link";
import { SiteBrand } from "@/components/layout/site-brand";
import type { PublicPlatformIdentity } from "@/features/admin/platform-identity-schema";

export function PublicFooter({ identity }: { identity: PublicPlatformIdentity }) {
  return (
    <footer className="site-footer">
      <div className="container site-footer__inner">
        <SiteBrand siteName={identity.siteName} />
        <p>{identity.tagline}</p>
        <nav aria-label="Información del proyecto" className="footer-links">
          <Link className="quiet-link" href="/publicaciones">Explorar artículos</Link>
          <Link className="quiet-link" href="/#proyecto">Conoce el proyecto</Link>
          <Link className="quiet-link" href="/terminos">Términos</Link>
          <Link className="quiet-link" href="/privacidad">Privacidad</Link>
          <Link className="quiet-link" href="/politica-de-publicaciones">Artículos permitidos</Link>
          {identity.supportEmail ? <a className="quiet-link" href={`mailto:${identity.supportEmail}`}>Contacto: {identity.supportEmail}</a> : null}
        </nav>
      </div>
    </footer>
  );
}
