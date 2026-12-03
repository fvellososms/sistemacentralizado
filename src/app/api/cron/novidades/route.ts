import { NextResponse } from "next/server";
import { avisarNovidadesATodos } from "@/modules/changelog/application/avisar-novidades";
import { errorResponse } from "@/shared/http/route-error";

export const dynamic = "force-dynamic";

const MAX_BYTES = 256 * 1024;

/**
 * POST { changelog }: called by the GitHub workflow when CHANGELOG.md changes on main.
 * Needs "Authorization: Bearer <CRON_SECRET>"; without CRON_SECRET the route stays disabled.
 */
export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }
  try {
    const body = await request.json();
    if (typeof body?.changelog !== "string" || new TextEncoder().encode(body.changelog).length > MAX_BYTES) {
      return NextResponse.json({ error: "Envie o CHANGELOG em texto (até 256 KB)." }, { status: 400 });
    }
    return NextResponse.json(await avisarNovidadesATodos(body.changelog));
  } catch (error) {
    return errorResponse(error, "Falha ao avisar as novidades.", "POST /api/cron/novidades");
  }
}
