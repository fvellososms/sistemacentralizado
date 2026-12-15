import { NextResponse } from "next/server";
import { importExpected } from "@/modules/documentos/server";
import { errorResponse } from "@/shared/http/route-error";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    return NextResponse.json(await importExpected(body));
  } catch (error) {
    return errorResponse(error, "Falha ao importar a lista.", "POST /api/documentos/esperados");
  }
}
