import { recordUserAction } from "@/modules/audit/server";
import { TASK_STAGES } from "@/modules/workspace";
import { NextResponse } from "next/server";
import { deleteTask, updateTask } from "@/modules/workspace/server";
import { getSessionUser } from "@/modules/users/server";
import { AppError } from "@/shared/errors/AppError";
import { parseIdParam } from "@/shared/http/route-params";

type Params = { params: Promise<{ id: string }> };

const parseId = ({ params }: Params) => parseIdParam(params);

export async function PATCH(request: Request, context: Params) {
  try {
    const task = await updateTask(await parseId(context), await request.json(), undefined, await getSessionUser());
    await recordUserAction({ action: "task_updated", entity: "task", entityId: task.id, details: `“${task.title}” (${task.company}) · etapa: ${TASK_STAGES[task.stage]}` });
    return NextResponse.json({ task });
  } catch (error) {
    if (error instanceof AppError) return NextResponse.json({ error: error.message }, { status: error.statusCode });
    console.error("Erro ao atualizar tarefa:", error);
    return NextResponse.json({ error: "Falha ao atualizar a tarefa." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, context: Params) {
  try {
    const id = await parseId(context);
    const removed = await deleteTask(id, undefined, await getSessionUser());
    await recordUserAction({ action: "task_deleted", entity: "task", entityId: id, details: removed ? `“${removed.title}” (${removed.company}) · ${removed.collaborator}` : null });
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof AppError) return NextResponse.json({ error: error.message }, { status: error.statusCode });
    console.error("Erro ao excluir tarefa:", error);
    return NextResponse.json({ error: "Falha ao excluir a tarefa." }, { status: 500 });
  }
}
