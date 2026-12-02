import { NextResponse } from "next/server";
import { addComment, isCommentEntity, listComments } from "@/modules/comments/server";
import { requireSession } from "@/modules/users/server";
import { AppError } from "@/shared/errors/AppError";
import { errorResponse } from "@/shared/http/route-error";

export const dynamic = "force-dynamic";

const parseTarget = (entity: unknown, id: unknown) => {
  const numeric = Number(id);
  if (!isCommentEntity(entity) || !Number.isSafeInteger(numeric) || numeric <= 0) throw AppError.badRequest("Registro inválido.");
  return { entity, id: numeric };
};

/** `?entidade=task|om&id=5` */
export async function GET(request: Request) {
  try {
    await requireSession();
    const params = new URL(request.url).searchParams;
    const { entity, id } = parseTarget(params.get("entidade"), params.get("id"));
    return NextResponse.json({ comentarios: await listComments(entity, id) });
  } catch (error) {
    return errorResponse(error, "Falha ao carregar os comentários.", "GET /api/comentarios");
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireSession();
    const body = await request.json().catch(() => ({}));
    const { entity, id } = parseTarget(body.entidade, body.id);
    return NextResponse.json({ comentario: await addComment(entity, id, body.texto, user) }, { status: 201 });
  } catch (error) {
    return errorResponse(error, "Falha ao salvar o comentário.", "POST /api/comentarios");
  }
}
