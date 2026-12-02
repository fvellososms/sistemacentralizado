import { NextResponse } from "next/server";
import { getQualityIndicators } from "@/modules/quality/server";
import { errorResponse } from "@/shared/http/route-error";

export const dynamic = "force-dynamic";

/** Aggregates for the dashboard quality indicators. `?meses=3|6|12` (default 6). */
export async function GET(request: Request) {
  try {
    const meses = Number(new URL(request.url).searchParams.get("meses"));
    return NextResponse.json(await getQualityIndicators(meses));
  } catch (error) {
    return errorResponse(error, "Falha ao carregar os indicadores.", "GET /api/qualidade/indicadores");
  }
}
