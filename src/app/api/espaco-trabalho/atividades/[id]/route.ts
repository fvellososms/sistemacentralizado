import { recordUserAction } from "@/modules/audit/server";
import { NextResponse } from "next/server";
import { activityLabel, deleteActivity, updateActivity } from "@/modules/workspace/server";
import { errorResponse } from "@/shared/http/route-error";
import { parseIdParam } from "@/shared/http/route-params";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Params) {
  try {
    const activity = await updateActivity(await parseIdParam(params), await request.json());
    await recordUserAction({ action: "activity_updated", entity: "activity", entityId: activity.id, details: activityLabel(activity) });
    return NextResponse.json({ activity });
  } catch (error) {
    return errorResponse(error, "Falha ao atualizar o registro.", "Erro ao atualizar atividade");
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const removed = await deleteActivity(await parseIdParam(params));
    await recordUserAction({ action: "activity_deleted", entity: "activity", entityId: removed.id, details: activityLabel(removed) });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error, "Falha ao excluir o registro.", "Erro ao excluir atividade");
  }
}
