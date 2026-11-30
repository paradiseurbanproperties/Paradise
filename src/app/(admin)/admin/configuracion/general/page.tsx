import { randomUUID } from "node:crypto";
import { notFound } from "next/navigation";
import { AdminPlatformIdentityView } from "@/features/admin/platform-identity-view";
import { getAdminPlatformIdentity } from "@/features/admin/platform-identity-repository";

export const metadata = { title: "Identidad pública de Paradise" };

export default async function AdminPlatformIdentityPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [query, result] = await Promise.all([
    searchParams,
    getAdminPlatformIdentity(),
  ]);
  if (!result.authorized) notFound();

  return (
    <AdminPlatformIdentityView
      change={typeof query.settings === "string" ? query.settings : ""}
      configuration={result.configuration}
      failed={result.error}
      createRequestId={randomUUID()}
    />
  );
}
