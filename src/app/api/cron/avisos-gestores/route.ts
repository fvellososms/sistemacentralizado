import { NextResponse } from "next/server";
import { purgeReadNotices } from "@/modules/notifications/server";
import { runQualityAlerts, runWeeklySummary } from "@/modules/quality/server";
import { sendWeeklyTeamReport } from "@/modules/weekly-report/server";
import { runManagerAlerts } from "@/modules/workspace/server";

export const dynamic = "force-dynamic";

/** One step failing (e.g. a table not migrated yet) must not stop the others. */
async function step<T>(name: string, run: () => Promise<T>): Promise<T | { erro: string }> {
  try {
    return await run();
  } catch (error) {
    console.error(`Falha em ${name} (cron avisos-gestores):`, error);
    return { erro: "falhou; veja o log do servidor" };
  }
}

/**
 * Daily alerts for the managers (tasks, quality, Friday summary), the Friday e-mail report and clean-up of old read notices. Called by
 * the Vercel Cron (vercel.json) with "Authorization: Bearer <CRON_SECRET>"; without CRON_SECRET the route stays disabled.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }
  const tarefas = await step("tarefas", () => runManagerAlerts());
  const qualidade = await step("qualidade", () => runQualityAlerts());
  const resumoSemanal = await step("resumo semanal", () => runWeeklySummary());
  const relatorioSemanal = await sendWeeklyTeamReport(); // Fridays only, once a day
  const avisosApagados = await purgeReadNotices();
  return NextResponse.json({ tarefas, qualidade, resumoSemanal, relatorioSemanal, avisosApagados });
}
