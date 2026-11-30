import Link from "next/link";
import { SiteBrand } from "@/components/layout/site-brand";
import { ThemePreferenceSelect } from "@/components/navigation/theme-preference-select";

export function PublicHeader({ siteName }: { siteName: string }) {
  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <SiteBrand siteName={siteName} />
        <nav aria-label="Navegación principal" className="site-nav">
          <Link href="/publicaciones">Explorar</Link>
          <Link href="/impacto">Nuestro impacto</Link>
          <Link href="/#principios">Principios</Link>
          <Link href="/#proyecto">El proyecto</Link>
          <Link href="/iniciar-sesion">Iniciar sesión</Link>
        </nav>
        <div className="site-header__actions">
          <Link className="button button--primary button--small" href="/registro">Crear cuenta</Link>
          <ThemePreferenceSelect />
        </div>
      </div>
    </header>
  );
}
