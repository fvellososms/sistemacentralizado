import { NextResponse } from "next/server";
import { listMembers, setMember } from "@/modules/documentos/server";
import { errorResponse } from "@/shared/http/route-error";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json({ members: await listMembers() });
  } catch (error) {
    return errorResponse(error, "Falha ao listar os acessos.", "GET /api/documentos/membros");
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    await setMember(body);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error, "Falha ao salvar o acesso.", "PUT /api/documentos/membros");
  }
}
