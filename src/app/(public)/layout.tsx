import type { ReactNode } from "react";
import { PublicFooter } from "@/components/layout/public-footer";
import { PublicHeader } from "@/components/navigation/public-header";

export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <a className="skip-link" href="#contenido">Saltar al contenido</a>
      <PublicHeader />
      {children}
      <PublicFooter />
    </>
  );
}
