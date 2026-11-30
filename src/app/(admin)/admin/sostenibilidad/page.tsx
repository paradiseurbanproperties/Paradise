import { notFound } from "next/navigation";
import { getAdminEnvironmentalFactorCatalog } from "@/features/sustainability/environmental-factor-repository";
import { EnvironmentalFactorView } from "@/features/sustainability/environmental-factor-view";

export const metadata = { title: "Factores ambientales" };

export default async function AdminEnvironmentalFactorsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [query, result] = await Promise.all([
    searchParams,
    getAdminEnvironmentalFactorCatalog(),
  ]);
  if (!result.authorized) notFound();

  return (
    <EnvironmentalFactorView
      change={typeof query.factor === "string" ? query.factor : ""}
      failed={result.error}
      reviewChange={typeof query.review === "string" ? query.review : ""}
      catalog={result.catalog}
    />
  );
}
