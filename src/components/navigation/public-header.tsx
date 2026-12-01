import Link from "next/link";
import { SiteBrand } from "@/components/layout/site-brand";
import { ThemeToggle } from "@/components/navigation/theme-toggle";

export function PublicHeader({ siteName, isAuthenticated, avatarUrl }: { siteName: string; isAuthenticated: boolean; avatarUrl: string | null }) {
  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <SiteBrand siteName={siteName} />
        <nav aria-label="Navegación principal" className="site-nav">
          <Link href="/publicaciones" prefetch={false}>Artículos</Link>
          <Link href="/mayoreo" prefetch={false}>Mayoreo</Link>
          <Link href="/donaciones" prefetch={false}>Donaciones</Link>
          <Link href="/impacto">Impacto</Link>
          <Link href="/#como-funciona">Cómo funciona</Link>
        </nav>
        <div className="site-header__actions">
          <ThemeToggle />
          <Link className="button button--primary button--small" href="/cuenta/publicaciones" prefetch={false}>Publicar artículo</Link>
          <Link aria-label={isAuthenticated ? "Mi cuenta" : "Iniciar sesión"} className="profile-action" href={isAuthenticated ? "/cuenta" : "/iniciar-sesion"} prefetch={false} title={isAuthenticated ? "Mi cuenta" : "Iniciar sesión"}>
            {isAuthenticated && avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- Public avatar is served from the Supabase Storage bucket.
              <img alt="" height="40" src={avatarUrl} width="40" />
            ) : (
              <svg aria-hidden="true" fill="none" height="22" viewBox="0 0 24 24" width="22">
                <circle cx="12" cy="8" r="3.5" stroke="currentColor" strokeWidth="1.7" />
                <path d="M4.5 20a7.5 7.5 0 0 1 15 0" stroke="currentColor" strokeLinecap="round" strokeWidth="1.7" />
              </svg>
            )}
          </Link>
        </div>
      </div>
    </header>
  );
}
