import { redirect } from "next/navigation";
import { NewPasswordForm } from "@/features/auth/new-password-form";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata = { title: "Nueva contraseña" };

export default async function NewPasswordPage() {
  try {
    const supabase = await createSupabaseServerClient();
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user) redirect("/recuperar");
  } catch {
    redirect("/recuperar");
  }

  return <NewPasswordForm />;
}
