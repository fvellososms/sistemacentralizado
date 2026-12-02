import { notify } from "@/modules/notifications/application/notifications";
import {
  COMPLIANCE_ALERT_MIN_ITEMS,
  COMPLIANCE_TARGET,
  INSPECTION_ALERT_DAYS,
  RECURRING_FAILURE_MIN,
  buildInspectionOverdueNotices,
  buildLowComplianceNotices,
  buildRecurringFailureNotices,
  buildWeeklySummaryNotices,
  isFriday,
  summarizeWeek,
} from "@/modules/notifications/domain/triggers";
import { getProjects } from "@/modules/projects/application/get-projects";
import { listManagerIds } from "@/modules/users/application/team";
import { todayInSaoPaulo } from "@/modules/workspace/domain/activities";
import { defaultTaskRepository } from "@/modules/workspace/infrastructure/task-repository";
import { complianceByProject, lastInspectionByProject, lowComplianceSites, recurringFailures } from "../domain/indicators";
import { indicatorsRepository } from "../infrastructure/indicators-repository";
import { defaultNaoConformidadeRepository } from "../infrastructure/nc-repository";

export interface QualityAlertsResult {
  obrasSemInspecao: number;
  conformidadeBaixa: number;
  itensRecorrentes: number;
  avisos: number;
}

/**
 * Daily job for the managers: sites in progress without an inspection for more than 30 days, sites below the
 * compliance target this month, and questions that failed 3 times or more this month at the same site.
 */
export async function runQualityAlerts(today = todayInSaoPaulo()): Promise<QualityAlertsResult> {
  const [managers, allProjects] = await Promise.all([listManagerIds(), getProjects()]);
  const projects = allProjects.filter((p) => p.status === "Em andamento");
  const names = new Map(allProjects.map((p) => [p.id, p.name]));
  const monthStart = `${today.slice(0, 7)}-01`;

  const [last, compliance, failing] = await Promise.all([
    indicatorsRepository.lastInspections(),
    indicatorsRepository.complianceRows(monthStart),
    indicatorsRepository.failingItems(monthStart),
  ]);

  const overdue = lastInspectionByProject(projects, last, today).flatMap((o) =>
    o.dias !== null && o.dias > INSPECTION_ALERT_DAYS ? [{ projectName: o.projectName, dias: o.dias }] : []
  );
  const low = lowComplianceSites(complianceByProject(compliance), COMPLIANCE_TARGET, COMPLIANCE_ALERT_MIN_ITEMS);
  const recurring = recurringFailures(failing, RECURRING_FAILURE_MIN).map((r) => ({
    projectName: names.get(r.projectId) ?? `Obra nº ${r.projectId}`,
    pergunta: r.pergunta,
    reprovados: r.reprovados,
  }));

  const avisos = await notify([
    ...buildInspectionOverdueNotices(overdue, managers),
    ...buildLowComplianceNotices(low, managers, COMPLIANCE_TARGET),
    ...buildRecurringFailureNotices(recurring, managers),
  ]);
  return { obrasSemInspecao: overdue.length, conformidadeBaixa: low.length, itensRecorrentes: recurring.length, avisos };
}

/** Friday summary for the managers: tasks finished and late, OMs registered and open in the week. Other days do nothing. */
export async function runWeeklySummary(today = todayInSaoPaulo()): Promise<{ enviado: boolean }> {
  if (!isFriday(today)) return { enviado: false };
  const [managers, tasks, oms] = await Promise.all([listManagerIds(), defaultTaskRepository.findMany(), defaultNaoConformidadeRepository.findMany()]);
  const summary = summarizeWeek(
    tasks.map((t) => ({ stage: t.stage, dueDate: t.dueDate, stageChangedOn: t.stageChangedAt ? todayInSaoPaulo(new Date(t.stageChangedAt)) : null })),
    oms.map((o) => ({ status: o.status, prazo: o.prazo, createdOn: todayInSaoPaulo(o.createdAt) })),
    today
  );
  await notify(buildWeeklySummaryNotices(summary, managers));
  return { enviado: true };
}
