import { NextResponse } from "next/server";
import { deleteDocument, getDocument, updateDocument } from "@/modules/documentos/server";
import { parseIdParam } from "@/shared/http/route-params";
import { errorResponse } from "@/shared/http/route-error";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    return NextResponse.json(await getDocument(await parseIdParam(params)));
  } catch (error) {
    return errorResponse(error, "Falha ao abrir o documento.", "GET /api/documentos/acervo/[id]");
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const body = await request.json().catch(() => ({}));
    await updateDocument(await parseIdParam(params), body);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error, "Falha ao salvar o documento.", "PATCH /api/documentos/acervo/[id]");
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const body = await request.json().catch(() => ({}));
    await deleteDocument(await parseIdParam(params), body);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error, "Falha ao excluir o documento.", "DELETE /api/documentos/acervo/[id]");
  }
}
