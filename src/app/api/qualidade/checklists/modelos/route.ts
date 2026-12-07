import { recordUserAction } from "@/modules/audit/server";
import { NextResponse } from "next/server";
import { auditoriaDoModelo, salvarModeloPeloUsuario } from "@/modules/checklists/server";
import { requireSession } from "@/modules/users/server";
import { errorResponse } from "@/shared/http/route-error";

export const dynamic = "force-dynamic";

/** POST { arquivo, csv, substituir? }: a signed-in user adds a template or edits one by replacing it (needs `substituir: true`). */
export async function POST(request: Request) {
  try {
    await requireSession();
    const salvo = await salvarModeloPeloUsuario(await request.json());
    await recordUserAction({ ...auditoriaDoModelo(salvo), entity: "checklist", entityId: salvo.modelo.id });
    return NextResponse.json(salvo, { status: salvo.substituiu ? 200 : 201 });
  } catch (error) {
    return errorResponse(error, "Falha ao salvar o checklist.", "POST /api/qualidade/checklists/modelos");
  }
}
