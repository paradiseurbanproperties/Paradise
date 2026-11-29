import { RegisterForm } from "@/features/auth/register-form";

export const metadata = { title: "Crear cuenta" };

export default function RegisterPage() {
  return <RegisterForm siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? ""} />;
}
