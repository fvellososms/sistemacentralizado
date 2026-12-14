import { NextResponse } from "next/server";
import { listCategories, saveCategory } from "@/modules/documentos/server";
import { errorResponse } from "@/shared/http/route-error";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json({ categories: await listCategories() });
  } catch (error) {
    return errorResponse(error, "Falha ao listar as categorias.", "GET /api/documentos/categorias");
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    return NextResponse.json(await saveCategory(null, body), { status: 201 });
  } catch (error) {
    return errorResponse(error, "Falha ao criar a categoria.", "POST /api/documentos/categorias");
  }
}
