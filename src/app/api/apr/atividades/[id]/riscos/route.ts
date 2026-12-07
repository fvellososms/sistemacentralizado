import { listarRiscosDaAtividade } from "@/modules/sst/server";
import { errorResponse } from "@/shared/http/route-error";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    return Response.json({ riscos: await listarRiscosDaAtividade((await ctx.params).id) });
  } catch (error) {
    return errorResponse(error, "Falha ao carregar riscos da atividade.", "GET /api/apr/atividades/[id]/riscos");
  }
}
