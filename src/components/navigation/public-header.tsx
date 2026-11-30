import Link from "next/link";
import { SiteBrand } from "@/components/layout/site-brand";
import { ThemePreferenceSelect } from "@/components/navigation/theme-preference-select";
import { signOutAction } from "@/features/auth/actions";

export function PublicHeader({ siteName, isAuthenticated }: { siteName: string; isAuthenticated: boolean }) {
  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <SiteBrand siteName={siteName} />
        <nav aria-label="Navegación principal" className="site-nav">
          <Link href="/publicaciones">Artículos</Link>
          <Link href="/impacto">Impacto</Link>
          <Link href="/#como-funciona">Cómo funciona</Link>
          {isAuthenticated ? <Link href="/cuenta">Mi cuenta</Link> : <Link href="/iniciar-sesion">Iniciar sesión</Link>}
          {isAuthenticated && (
            <form action={signOutAction} className="site-nav__form">
              <button className="site-nav__logout" type="submit">Cerrar sesión</button>
            </form>
          )}
        </nav>
        <div className="site-header__actions">
          <Link className="button button--primary button--small" href="/cuenta/publicaciones">Publicar artículo</Link>
          <ThemePreferenceSelect />
        </div>
      </div>
    </header>
  );
}
