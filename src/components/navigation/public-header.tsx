import Link from "next/link";
import { SiteBrand } from "@/components/layout/site-brand";
import { ThemePreferenceSelect } from "@/components/navigation/theme-preference-select";

export function PublicHeader() {
  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <SiteBrand />
        <nav aria-label="Navegación principal" className="site-nav">
          <Link href="/#principios">Principios</Link>
          <Link href="/#proyecto">El proyecto</Link>
        </nav>
        <div className="site-header__actions">
          <ThemePreferenceSelect />
        </div>
      </div>
    </header>
  );
}
