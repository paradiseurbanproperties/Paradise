import { randomUUID } from "node:crypto";
import { notFound } from "next/navigation";
import { AdminCategoryConfigurationView } from "@/features/admin/admin-category-configuration-view";
import { getAdminCategoryConfiguration } from "@/features/admin/admin-category-repository";

export const metadata = { title: "Configuración de categorías" };

export default async function AdminConfigurationPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [query, result] = await Promise.all([
    searchParams,
    getAdminCategoryConfiguration(),
  ]);
  if (!result.authorized) notFound();

  return (
    <AdminCategoryConfigurationView
      change={typeof query.category === "string" ? query.category : ""}
      configuration={result.configuration}
      failed={result.error}
      createRequestId={randomUUID()}
    />
  );
}
