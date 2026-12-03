import { recordUserAction } from "@/modules/audit/server";
import { NextResponse } from "next/server";
import { criarModeloPeloUsuario } from "@/modules/checklists/server";
import { requireSession } from "@/modules/users/server";
import { errorResponse } from "@/shared/http/route-error";

export const dynamic = "force-dynamic";

/** POST { arquivo, csv }: a signed-in user adds a new checklist template (existing names are refused). */
export async function POST(request: Request) {
  try {
    const sessao = await requireSession();
    const body = await request.json();
    const modelo = await criarModeloPeloUsuario(body);
    await recordUserAction({ action: "checklist_imported", entity: "checklist", entityId: modelo.id, details: `Novo modelo: ${modelo.nome} (por ${sessao.name})` });
    return NextResponse.json({ modelo }, { status: 201 });
  } catch (error) {
    return errorResponse(error, "Falha ao criar o checklist.", "POST /api/qualidade/checklists/modelos");
  }
}
