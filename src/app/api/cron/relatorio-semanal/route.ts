import { NextResponse } from "next/server";
import { sendWeeklyTeamReport } from "@/modules/weekly-report/server";

export const dynamic = "force-dynamic";

/**
 * Sends the weekly team report by hand (`?forcar=1` ignores the Friday rule and the once-a-day rule). The Friday
 * delivery itself runs inside the daily job /api/cron/avisos-gestores. Needs "Authorization: Bearer <CRON_SECRET>".
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }
  return NextResponse.json(await sendWeeklyTeamReport({ force: new URL(request.url).searchParams.get("forcar") === "1" }));
}
