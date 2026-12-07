import { cookies } from "next/headers";
import { COOKIE_OBRA, resolverObraDaSessao } from "@/modules/apr/server";
import { AppError } from "@/shared/errors/AppError";

export const dynamic = "force-dynamic";

/**
 * Selects the project (obra) of the APR screens, following the header selector ({ projectId }).
 * { obraId } still selects a row of the APR table directly. The user always comes from the login session.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { obraId?: unknown; projectId?: unknown };
  try {
    const obraId = await resolverObraDaSessao(body);
    const store = await cookies();
    const mudou = store.get(COOKIE_OBRA)?.value !== String(obraId);
    store.set(COOKIE_OBRA, String(obraId), {
      path: "/",
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24 * 30,
    });
    return Response.json({ ok: true, obraId, mudou });
  } catch (error) {
    if (error instanceof AppError) return Response.json({ error: error.message }, { status: error.statusCode });
    console.error("POST /api/apr/sessao:", error);
    return Response.json({ error: "Não foi possível selecionar a obra." }, { status: 503 });
  }
}
