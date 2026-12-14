import { NextResponse } from "next/server";
import { listHistory } from "@/modules/documentos/server";
import { errorResponse } from "@/shared/http/route-error";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    return NextResponse.json({ actions: await listHistory(new URL(request.url).searchParams) });
  } catch (error) {
    return errorResponse(error, "Falha ao carregar o histórico.", "GET /api/documentos/historico");
  }
}
