import { NextResponse } from "next/server";
import { sendWeeklyReportNow, weeklyReportStatus } from "@/modules/weekly-report/server";
import { requireAdmin } from "@/modules/users/server";
import { withDatabase } from "@/shared/errors/with-database";
import { errorResponse } from "@/shared/http/route-error";

export const dynamic = "force-dynamic";

/** Where the weekly report goes and how the last attempts ended. */
export async function GET() {
  try {
    await requireAdmin();
    return NextResponse.json(await withDatabase(() => weeklyReportStatus()));
  } catch (error) {
    return errorResponse(error, "Falha ao consultar o relatório semanal.", "GET /api/admin/relatorio-semanal");
  }
}

/** Sends the report right now to the configured address. */
export async function POST() {
  try {
    return NextResponse.json(await sendWeeklyReportNow(await requireAdmin()));
  } catch (error) {
    return errorResponse(error, "Falha ao enviar o relatório semanal.", "POST /api/admin/relatorio-semanal");
  }
}
