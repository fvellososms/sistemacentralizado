import { NextResponse } from "next/server";
import { removeCategory, saveSubcategory } from "@/modules/documentos/server";
import { parseIdParam } from "@/shared/http/route-params";
import { errorResponse } from "@/shared/http/route-error";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const body = await request.json().catch(() => ({}));
    return NextResponse.json(await saveSubcategory(await parseIdParam(params), body));
  } catch (error) {
    return errorResponse(error, "Falha ao editar a subcategoria.", "PATCH /api/documentos/subcategorias/[id]");
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await removeCategory("subcategoria", await parseIdParam(params));
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error, "Falha ao remover a subcategoria.", "DELETE /api/documentos/subcategorias/[id]");
  }
}
