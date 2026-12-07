import { buscarRiscosPorNome, obterRiscoBase } from "@/modules/sst/server";
import { errorResponse } from "@/shared/http/route-error";

export const dynamic = "force-dynamic";

/** Busca de riscos cadastrados para inclusão manual (autocomplete), ou um risco pelo id. */
export async function GET(req: Request) {
  try {
    const params = new URL(req.url).searchParams;
    const id = params.get("id");
    if (id) return Response.json({ risco: await obterRiscoBase(id) });
    return Response.json({ itens: await buscarRiscosPorNome(params.get("q")) });
  } catch (error) {
    return errorResponse(error, "Falha ao buscar riscos.", "GET /api/apr/riscos");
  }
}
