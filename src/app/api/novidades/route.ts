import { NextResponse } from "next/server";
import { listarNovidades } from "@/modules/changelog/server";
import { requireSession } from "@/modules/users/server";
import { errorResponse } from "@/shared/http/route-error";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireSession();
    return NextResponse.json({ versoes: await listarNovidades() });
  } catch (error) {
    return errorResponse(error, "Falha ao carregar as novidades.", "GET /api/novidades");
  }
}
