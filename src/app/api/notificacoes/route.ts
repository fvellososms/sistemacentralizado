import { NextResponse } from "next/server";
import { syncNovidades } from "@/modules/changelog/server";
import { listMyNotices, markMyNoticesRead } from "@/modules/notifications/server";
import { requireSession } from "@/modules/users/server";
import { syncDueReminders } from "@/modules/workspace/server";
import { errorResponse } from "@/shared/http/route-error";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireSession();
    await syncDueReminders(user.id); // reminders whose time has come become notices here
    await syncNovidades(user.id); // releases published since the last visit become notices here
    return NextResponse.json(await listMyNotices(user.id));
  } catch (error) {
    return errorResponse(error, "Falha ao carregar as notificações.", "GET /api/notificacoes");
  }
}

/** Body: { ids: number[] } marks those notices as read; { todas: true } marks all of the logged user's. */
export async function PATCH(request: Request) {
  try {
    const user = await requireSession();
    const body = await request.json().catch(() => ({}));
    const ids = Array.isArray(body.ids) ? body.ids.filter((n: unknown): n is number => Number.isSafeInteger(n) && (n as number) > 0).slice(0, 100) : undefined;
    if (body.todas !== true && !ids?.length) return NextResponse.json({ error: "Informe as notificações." }, { status: 400 });
    await markMyNoticesRead(user.id, body.todas === true ? undefined : ids);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error, "Falha ao marcar como lida.", "PATCH /api/notificacoes");
  }
}
