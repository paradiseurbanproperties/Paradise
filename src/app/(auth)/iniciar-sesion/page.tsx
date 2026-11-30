import { SignInForm } from "@/features/auth/sign-in-form";
import { hasAuthenticatedSession } from "@/features/auth/dal";
import { getSafeInternalPath } from "@/lib/security/safe-internal-path";
import { redirect } from "next/navigation";

export const metadata = { title: "Iniciar sesión" };

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const params = await searchParams;
  const next = getSafeInternalPath(typeof params.next === "string" ? params.next : "/cuenta");
  if (await hasAuthenticatedSession()) redirect(next);
  return <SignInForm next={next} siteKey={process.env.NEXT_PUBLIC_HCAPTCHA_SITE_KEY ?? ""} />;
}
