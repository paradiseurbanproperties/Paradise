import Link from "next/link";
import { SiteBrand } from "@/components/layout/site-brand";

export default function NotFound() {
  return (
    <main className="container message-page">
      <SiteBrand />
      <p className="eyebrow">Error 404</p>
      <h1>No encontramos esta página.</h1>
      <p>La dirección puede haber cambiado o todavía no forma parte de Paradise.</p>
      <Link className="action-button" href="/">Volver al inicio</Link>
    </main>
  );
}
