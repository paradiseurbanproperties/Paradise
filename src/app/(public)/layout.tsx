import type { Metadata } from "next";
import type { ReactNode } from "react";
import { PublicFooter } from "@/components/layout/public-footer";
import { PublicHeader } from "@/components/navigation/public-header";
import { getPublicPlatformIdentity } from "@/features/admin/platform-identity-repository";

export async function generateMetadata(): Promise<Metadata> {
  const identity = await getPublicPlatformIdentity();
  const title = `${identity.siteName} | Economía circular`;
  return {
    applicationName: identity.siteName,
    title: { default: title, template: `%s | ${identity.siteName}` },
    description: identity.tagline,
    openGraph: { siteName: identity.siteName, title, description: identity.tagline },
    twitter: { title, description: identity.tagline },
  };
}

export default async function PublicLayout({ children }: { children: ReactNode }) {
  const identity = await getPublicPlatformIdentity();
  return (
    <>
      <a className="skip-link" href="#contenido">Saltar al contenido</a>
      <PublicHeader siteName={identity.siteName} />
      {children}
      <PublicFooter identity={identity} />
    </>
  );
}
