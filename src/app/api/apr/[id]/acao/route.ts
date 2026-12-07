import { recordUserAction } from "@/modules/audit/server";
import { executarAcaoApr } from "@/modules/apr/server";
import { errorResponse } from "@/shared/http/route-error";

export const dynamic = "force-dynamic";

const AUDIT = { submeter: "apr_submitted", aprovar: "apr_approved", reprovar: "apr_rejected" } as const;

/** Transições de estado: submeter (autor), aprovar / reprovar (aprovador). */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const id = Number((await ctx.params).id);
    const body = (await req.json().catch(() => ({}))) as { acao?: unknown; motivo?: unknown };
    const { acao, codigo } = await executarAcaoApr(id, body.acao, body.motivo);
    await recordUserAction({ action: AUDIT[acao], entity: "apr", entityId: id, details: `APR ${codigo}` });
    return Response.json({ ok: true });
  } catch (error) {
    return errorResponse(error, "Falha ao executar ação.", "POST /api/apr/[id]/acao");
  }
}
