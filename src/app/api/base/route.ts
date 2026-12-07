import { recordUserAction } from "@/modules/audit/server";
import { carregarBaseAdmin, salvarItemBase } from "@/modules/apr/server";
import { errorResponse } from "@/shared/http/route-error";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return Response.json(await carregarBaseAdmin());
  } catch (error) {
    return errorResponse(error, "Falha ao carregar base.", "GET /api/base");
  }
}

/** POST { tipo: "atividade" | "risco" | "controle" | "termo" | "busca_revisada", item } */
export async function POST(req: Request) {
  try {
    const { audit, ...result } = await salvarItemBase(await req.json().catch(() => null));
    if (audit) await recordUserAction({ action: "base_updated", entity: "base", details: audit });
    return Response.json(result);
  } catch (error) {
    return errorResponse(error, "Falha ao salvar.", "POST /api/base");
  }
}
