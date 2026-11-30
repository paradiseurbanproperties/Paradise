import { getMyDataExport } from "@/features/privacy/export-repository";

export async function GET() {
  const headers = {
    "Cache-Control": "private, no-store, max-age=0",
    "X-Content-Type-Options": "nosniff",
  };

  try {
    const data = await getMyDataExport();
    if (!data) return Response.json({ error: "Inicia sesión para descargar tus datos." }, { status: 401, headers });
    const date = new Date().toISOString().slice(0, 10);
    return Response.json(data, {
      headers: {
        ...headers,
        "Content-Disposition": `attachment; filename="paradise-datos-${date}.json"`,
      },
    });
  } catch {
    return Response.json({ error: "No se pudo completar la exportación. Inténtalo más tarde." }, { status: 503, headers });
  }
}
