import Link from "next/link";
import { SiteBrand } from "@/components/layout/site-brand";

export function PublicFooter() {
  return (
    <footer className="site-footer">
      <div className="container site-footer__inner">
        <SiteBrand />
        <p>Dale una segunda vida. Construye un mejor planeta.</p>
        <nav aria-label="Información del proyecto" className="footer-links">
          <Link className="quiet-link" href="/publicaciones">Explorar artículos</Link>
          <Link className="quiet-link" href="/#proyecto">Conoce el proyecto</Link>
          <Link className="quiet-link" href="/terminos">Términos</Link>
          <Link className="quiet-link" href="/privacidad">Privacidad</Link>
          <Link className="quiet-link" href="/politica-de-publicaciones">Artículos permitidos</Link>
        </nav>
      </div>
    </footer>
  );
}
