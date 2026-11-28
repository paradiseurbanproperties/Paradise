import Link from "next/link";
import { SiteBrand } from "@/components/layout/site-brand";

export function PublicFooter() {
  return (
    <footer className="site-footer">
      <div className="container site-footer__inner">
        <SiteBrand />
        <p>Dale una segunda vida. Construye un mejor planeta.</p>
        <Link className="quiet-link" href="/#proyecto">Conoce el proyecto</Link>
      </div>
    </footer>
  );
}
