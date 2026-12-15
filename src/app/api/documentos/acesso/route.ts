import { NextResponse } from "next/server";
import { requirePortal } from "@/modules/documentos/server";
import { errorResponse } from "@/shared/http/route-error";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { name, profile } = await requirePortal("consultar");
    return NextResponse.json({ name, profile });
  } catch (error) {
    return errorResponse(error, "Falha ao verificar o acesso.", "GET /api/documentos/acesso");
  }
}
