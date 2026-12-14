import { NextResponse } from "next/server";
import { removeCategory, saveCategory } from "@/modules/documentos/server";
import { parseIdParam } from "@/shared/http/route-params";
import { errorResponse } from "@/shared/http/route-error";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const body = await request.json().catch(() => ({}));
    return NextResponse.json(await saveCategory(await parseIdParam(params), body));
  } catch (error) {
    return errorResponse(error, "Falha ao editar a categoria.", "PATCH /api/documentos/categorias/[id]");
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await removeCategory("categoria", await parseIdParam(params));
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error, "Falha ao remover a categoria.", "DELETE /api/documentos/categorias/[id]");
  }
}
