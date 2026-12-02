import { NextResponse } from "next/server";
import { deleteComment } from "@/modules/comments/server";
import { requireSession } from "@/modules/users/server";
import { errorResponse } from "@/shared/http/route-error";
import { parseIdParam } from "@/shared/http/route-params";

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireSession();
    await deleteComment(await parseIdParam(params), user);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error, "Falha ao excluir o comentário.", "DELETE /api/comentarios/[id]");
  }
}
