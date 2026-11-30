import { randomUUID } from "node:crypto";
import { notFound } from "next/navigation";
import { getAdminFinanceReport } from "@/features/admin/finance-repository";
import { parseAdminFinanceQuery } from "@/features/admin/finance-schema";
import { AdminFinanceView } from "@/features/admin/finance-view";

export const metadata = { title: "Finanzas y comisiones" };

export default async function AdminFinancePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const parsed = parseAdminFinanceQuery(query);
  if (parsed.invalid || !parsed.filters) notFound();

  const result = await getAdminFinanceReport(parsed.filters);
  if (!result.authorized) notFound();

  return (
    <AdminFinanceView
      change={typeof query.change === "string" ? query.change : ""}
      filters={parsed.filters}
      requestId={randomUUID()}
      report={result.report}
      failed={result.error}
    />
  );
}
