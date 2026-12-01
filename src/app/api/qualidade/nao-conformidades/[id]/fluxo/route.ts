import { recordUserAction } from "@/modules/audit/server";
import { NextResponse } from "next/server";
import { executeNcAction } from "@/modules/quality/server";
import { requireSession } from "@/modules/users/server";
import { errorResponse } from "@/shared/http/route-error";
import { parseIdParam } from "@/shared/http/route-params";

/**
 * POST { acao, ... } runs one step of the NC cycle:
 * definir_plano, concluir_acao, enviar_verificacao, verificar (admin), prorrogar (admin), cancelar (admin).
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const id = await parseIdParam(params);
    const body = await request.json();
    const result = await executeNcAction(id, body, await requireSession());
    // Verification, new deadline and cancellation are already recorded by the use case.
    const step = ({ definir_plano: "plano de ação salvo", concluir_acao: "ação concluída", enviar_verificacao: "enviada para verificação" } as Record<string, string>)[body.acao];
    if (step) await recordUserAction({ action: "nc_updated", entity: "nc", entityId: id, details: `${result.naoConformidade.titulo} · ${step}` });
    return NextResponse.json(result);
  } catch (error) {
    return errorResponse(error, "Falha ao atualizar a oportunidade de melhoria.", "POST /api/qualidade/nao-conformidades/[id]/fluxo");
  }
}
