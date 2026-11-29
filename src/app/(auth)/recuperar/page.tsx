import { RecoveryForm } from "@/features/auth/recovery-form";

export const metadata = { title: "Recuperar contraseña" };

export default function RecoveryPage() {
  return <RecoveryForm siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? ""} />;
}
