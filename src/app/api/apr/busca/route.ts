import { sugerirAtividades } from "@/modules/apr/server";
import { errorResponse } from "@/shared/http/route-error";

export const dynamic = "force-dynamic";

/** Busca atividades da base de conhecimento a partir de uma descrição livre (RF01–RF03, RN09). */
export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as { texto?: unknown; registrar?: unknown };
    return Response.json(await sugerirAtividades(body.texto, body.registrar === false ? false : undefined));
  } catch (error) {
    return errorResponse(error, "Não foi possível consultar a base de conhecimento.", "POST /api/apr/busca");
  }
}
