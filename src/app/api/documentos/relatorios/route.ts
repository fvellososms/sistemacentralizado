import { NextResponse } from "next/server";
import { getReport, getReportCsv } from "@/modules/documentos/server";
import { errorResponse } from "@/shared/http/route-error";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams;
    if (params.get("formato") !== "csv") return NextResponse.json(await getReport(params));
    const headers = { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="relatorio-documentos.csv"' };
    return new NextResponse(await getReportCsv(params), { headers });
  } catch (error) {
    return errorResponse(error, "Falha ao gerar o relatório.", "GET /api/documentos/relatorios");
  }
}
