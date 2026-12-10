import { ResendConfirmationForm } from "@/features/auth/resend-confirmation-form";

export const metadata = { title: "Reenviar confirmación" };

export default function ResendConfirmationPage() {
  return <ResendConfirmationForm siteKey={process.env.NEXT_PUBLIC_HCAPTCHA_SITE_KEY ?? ""} />;
}
