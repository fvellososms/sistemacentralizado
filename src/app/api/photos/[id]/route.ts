import { recordUserAction } from "@/modules/audit/server";
import { NextResponse } from "next/server";
import { deletePhoto } from "@/modules/rdo/server";
import { AppError } from "@/shared/errors/AppError";
import { parseIdParam } from "@/shared/http/route-params";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function DELETE(request: Request, { params }: RouteParams) {
  try {
    const photoId = await parseIdParam(params);
    if (isNaN(photoId)) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 });
    }

    const description = await deletePhoto(photoId);
    await recordUserAction({ action: "photo_deleted", entity: "rdo", details: `Foto #${photoId}${description ? ` · ${description}` : ""}` });
    return NextResponse.json({ success: true, message: "Foto removida com sucesso!" });
  } catch (error) {
    if (error instanceof AppError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    console.error("Error deleting photo:", error);
    return NextResponse.json({ error: "Erro ao excluir foto" }, { status: 500 });
  }
}
