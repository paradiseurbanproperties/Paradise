import { parseAdminFinanceQuery } from "@/features/admin/finance-schema";
import { serializeAdminFinanceCsv } from "@/features/admin/finance-csv";
import { getAdminFinanceReport } from "@/features/admin/finance-repository";

function noStoreJson(status: number, message: string) {
  return Response.json({ error: message }, {
    status,
    headers: { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
  });
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const parsed = parseAdminFinanceQuery(Object.fromEntries(url.searchParams.entries()));
  if (parsed.invalid || !parsed.filters) return noStoreJson(400, "Filtros inválidos.");

  const result = await getAdminFinanceReport(parsed.filters, { limit: 5000, offset: 0 });
  if (!result.authorized) return noStoreJson(404, "Reporte no disponible.");
  if (result.error || !result.report) return noStoreJson(503, "No se pudo preparar el reporte.");
  if (result.report.hasMore) return noStoreJson(413, "Reduce el periodo o agrega filtros para exportar hasta 5,000 filas.");

  const csv = serializeAdminFinanceCsv(result.report);
  return new Response(csv, {
    headers: {
      "Cache-Control": "private, no-store",
      "Content-Disposition": `attachment; filename="paradise-finanzas-${parsed.filters.from}-${parsed.filters.to}.csv"`,
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Content-Type": "text/csv; charset=utf-8",
      "Referrer-Policy": "no-referrer",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
