import { NextResponse } from "next/server";
import { ACCESS_ACTIONS, listAuditLogs } from "@/modules/audit/server";
import { requireAdmin } from "@/modules/users/server";
import { errorResponse } from "@/shared/http/route-error";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await requireAdmin();
    const params = new URL(request.url).searchParams;
    const limit = parseInt(params.get("limite") ?? "200", 10);
    const actions = params.get("tipo") === "acessos" ? ACCESS_ACTIONS : undefined;
    return NextResponse.json({ logs: await listAuditLogs(isNaN(limit) ? 200 : limit, actions) });
  } catch (error) {
    return errorResponse(error, "Falha ao carregar a auditoria.", "GET /api/admin/auditoria");
  }
}
