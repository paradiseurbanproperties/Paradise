import Link from "next/link";
import { SiteBrand } from "@/components/layout/site-brand";
import { ThemePreferenceSelect } from "@/components/navigation/theme-preference-select";

export function PublicHeader({ siteName }: { siteName: string }) {
  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <SiteBrand siteName={siteName} />
        <nav aria-label="Navegación principal" className="site-nav">
          <Link href="/publicaciones">Artículos</Link>
          <Link href="/impacto">Impacto</Link>
          <Link href="/#como-funciona">Cómo funciona</Link>
          <Link href="/iniciar-sesion">Iniciar sesión</Link>
        </nav>
        <div className="site-header__actions">
          <Link className="button button--primary button--small" href="/cuenta/publicaciones">Publicar artículo</Link>
          <ThemePreferenceSelect />
        </div>
      </div>
    </header>
  );
}
