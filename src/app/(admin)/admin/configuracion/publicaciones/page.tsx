import { randomUUID } from "node:crypto";
import { notFound } from "next/navigation";
import { AdminListingImageSettingsView } from "@/features/admin/admin-listing-image-settings-view";
import { getAdminListingImageSettings } from "@/features/admin/admin-listing-image-settings-repository";

export const metadata = { title: "Límites de publicaciones" };

export default async function AdminListingImageSettingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [query, result] = await Promise.all([
    searchParams,
    getAdminListingImageSettings(),
  ]);
  if (!result.authorized) notFound();

  return (
    <AdminListingImageSettingsView
      change={typeof query.settings === "string" ? query.settings : ""}
      configuration={result.configuration}
      failed={result.error}
      createRequestId={randomUUID()}
    />
  );
}
