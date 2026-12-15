import { NextResponse } from "next/server";
import { getSettings, saveSettings } from "@/modules/documentos/server";
import { errorResponse } from "@/shared/http/route-error";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    return NextResponse.json(await getSettings(new URL(request.url).searchParams));
  } catch (error) {
    return errorResponse(error, "Falha ao carregar as configurações.", "GET /api/documentos/configuracoes");
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    await saveSettings(body);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error, "Falha ao salvar as configurações.", "PUT /api/documentos/configuracoes");
  }
}
