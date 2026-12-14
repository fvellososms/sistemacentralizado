import { NextResponse } from "next/server";
import { getDashboard } from "@/modules/documentos/server";
import { errorResponse } from "@/shared/http/route-error";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    return NextResponse.json(await getDashboard(new URL(request.url).searchParams));
  } catch (error) {
    return errorResponse(error, "Falha ao carregar o painel.", "GET /api/documentos/dashboard");
  }
}
