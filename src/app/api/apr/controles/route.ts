import { buscarControlesPorNome } from "@/modules/sst/server";
import { errorResponse } from "@/shared/http/route-error";

export const dynamic = "force-dynamic";

/** Busca de medidas de controle cadastradas para inclusão manual (autocomplete). */
export async function GET(req: Request) {
  try {
    return Response.json({ itens: await buscarControlesPorNome(new URL(req.url).searchParams.get("q")) });
  } catch (error) {
    return errorResponse(error, "Falha ao buscar medidas de controle.", "GET /api/apr/controles");
  }
}
