import { NextResponse } from "next/server";
import { listDocuments } from "@/modules/documentos/server";
import { errorResponse } from "@/shared/http/route-error";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    return NextResponse.json(await listDocuments(new URL(request.url).searchParams));
  } catch (error) {
    return errorResponse(error, "Falha ao listar os documentos.", "GET /api/documentos/acervo");
  }
}
