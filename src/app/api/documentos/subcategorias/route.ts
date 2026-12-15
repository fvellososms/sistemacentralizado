import { NextResponse } from "next/server";
import { saveSubcategory } from "@/modules/documentos/server";
import { errorResponse } from "@/shared/http/route-error";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    return NextResponse.json(await saveSubcategory(null, body), { status: 201 });
  } catch (error) {
    return errorResponse(error, "Falha ao criar a subcategoria.", "POST /api/documentos/subcategorias");
  }
}
