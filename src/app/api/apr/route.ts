import { recordUserAction } from "@/modules/audit/server";
import { criarApr, listarAprs } from "@/modules/apr/server";
import { errorResponse } from "@/shared/http/route-error";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const itens = await listarAprs(Object.fromEntries(new URL(req.url).searchParams));
    return Response.json({ itens });
  } catch (error) {
    return errorResponse(error, "Falha ao listar APRs.", "GET /api/apr");
  }
}

export async function POST(req: Request) {
  try {
    const result = await criarApr(await req.json().catch(() => null));
    if (!result.ok) return Response.json({ error: "Verifique os campos obrigatórios.", erros: result.erros }, { status: 422 });
    await recordUserAction({ action: "apr_created", entity: "apr", entityId: result.id, details: result.detalhe });
    return Response.json({ id: result.id }, { status: 201 });
  } catch (error) {
    return errorResponse(error, "Falha ao salvar APR.", "POST /api/apr");
  }
}
