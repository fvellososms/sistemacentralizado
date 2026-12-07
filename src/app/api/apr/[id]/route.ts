import { recordUserAction } from "@/modules/audit/server";
import { atualizarApr, carregarApr } from "@/modules/apr/server";
import { errorResponse } from "@/shared/http/route-error";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const a = await carregarApr(Number((await ctx.params).id));
    if (!a) return Response.json({ error: "APR não encontrada." }, { status: 404 });
    return Response.json(a);
  } catch (error) {
    return errorResponse(error, "Falha ao carregar APR.", "GET /api/apr/[id]");
  }
}

export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const id = Number((await ctx.params).id);
    const result = await atualizarApr(id, await req.json().catch(() => null));
    if (!result.ok) return Response.json({ error: "Verifique os campos obrigatórios.", erros: result.erros }, { status: 422 });
    // The wizard saves at every step: one entry per editing session.
    await recordUserAction({ action: "apr_updated", entity: "apr", entityId: id, details: result.detalhe }, { collapseMinutes: 10 });
    return Response.json({ id });
  } catch (error) {
    return errorResponse(error, "Falha ao salvar APR.", "PUT /api/apr/[id]");
  }
}
