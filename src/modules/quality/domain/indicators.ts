/**
 * Quality indicators of the dashboard: checklist compliance by site and over time, the items that fail
 * most, the date of the last inspection of each site and the situation of the improvement opportunities (OM).
 * Pure rules over rows already aggregated by the database.
 */

import { calculateComplianceFromCounts } from "./checklists.ts";
import { calcularIndicadoresNc, normalizeNcStatus, type NcIndicadores } from "./nc-workflow.ts";

/** Checklist answers of one site in one month. */
export interface ComplianceRow {
  projectId: number;
  projectName: string;
  month: string; // YYYY-MM
  inspecoes: number;
  conformes: number;
  naoConformes: number;
}

/** How many times a question was answered "Não conforme" (and answered at all) at one site. */
export interface FailingItemRow {
  projectId: number;
  modeloNome: string;
  pergunta: string;
  reprovados: number;
  avaliados: number;
}

export interface LastInspectionRow {
  projectId: number;
  dataInspecao: string; // YYYY-MM-DD
}

export interface OmRow {
  projectId: number;
  projectName: string | null;
  status: string;
  prazo: string;
  dataOcorrencia: string;
  encerradaEm?: string | null;
  resolvidaEm?: string | null;
}

export const INDICATOR_MONTHS_OPTIONS = [3, 6, 12] as const;
export const INSPECTION_OK_DAYS = 14;
export const INSPECTION_STALE_DAYS = 30;
export const TOP_FAILING_ITEMS = 10;

export interface ComplianceSummary {
  percentage: number | null; // null: nothing evaluated, never shown as 0% or 100%
  evaluated: number;
  inspecoes: number;
}

const MONTH_NAMES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

/** "2026-11" -> "nov/26". */
export function monthLabel(month: string): string {
  const [year, m] = month.split("-");
  return `${MONTH_NAMES[Number(m) - 1] ?? m}/${year.slice(2)}`;
}

/** The `count` months ending at the month of `today`, oldest first. */
export function lastMonths(today: string, count: number): string[] {
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7)) - 1;
  return Array.from({ length: count }, (_, i) => {
    const index = year * 12 + month - (count - 1 - i);
    return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
  });
}

/** First day (YYYY-MM-DD) of the oldest of the last `count` months: where the queries start. */
export const periodStart = (today: string, count: number) => `${lastMonths(today, count)[0]}-01`;

function summarize(rows: readonly ComplianceRow[]): ComplianceSummary {
  const result = calculateComplianceFromCounts(rows.map((r) => ({ conformes: r.conformes, naoConformes: r.naoConformes, naoAplica: 0 })));
  return { percentage: result.percentage, evaluated: result.evaluatedCount, inspecoes: rows.reduce((n, r) => n + r.inspecoes, 0) };
}

/** Compliance of the whole selection (all sites, or only `projectId`). */
export function overallCompliance(rows: readonly ComplianceRow[], projectId?: number | null): ComplianceSummary {
  return summarize(projectId ? rows.filter((r) => r.projectId === projectId) : rows);
}

export interface ProjectCompliance extends ComplianceSummary {
  projectId: number;
  projectName: string;
}

/** One line per site that had inspections in the period, the lowest compliance first (what needs attention). */
export function complianceByProject(rows: readonly ComplianceRow[]): ProjectCompliance[] {
  const groups = new Map<number, ComplianceRow[]>();
  for (const r of rows) groups.set(r.projectId, [...(groups.get(r.projectId) ?? []), r]);
  return [...groups.entries()]
    .map(([projectId, list]) => ({ projectId, projectName: list[0].projectName, ...summarize(list) }))
    .sort(
      (a, b) =>
        (a.percentage ?? Infinity) - (b.percentage ?? Infinity) || a.projectName.localeCompare(b.projectName, "pt-BR")
    );
}

export interface MonthCompliance extends ComplianceSummary {
  month: string;
}

/** Compliance month by month (months without inspections stay in the series, with no percentage). */
export function complianceByMonth(rows: readonly ComplianceRow[], months: readonly string[], projectId?: number | null): MonthCompliance[] {
  const scope = projectId ? rows.filter((r) => r.projectId === projectId) : rows;
  return months.map((month) => ({ month, ...summarize(scope.filter((r) => r.month === month)) }));
}

export interface TopFailingItem {
  modeloNome: string;
  pergunta: string;
  reprovados: number;
  avaliados: number;
  taxa: number; // % of the times it was answered that it failed
}

/** Items that fail most (all sites, or only `projectId`), by number of failures. */
export function topFailingItems(rows: readonly FailingItemRow[], projectId?: number | null, limit = TOP_FAILING_ITEMS): TopFailingItem[] {
  const groups = new Map<string, TopFailingItem>();
  for (const r of rows) {
    if (projectId && r.projectId !== projectId) continue;
    const key = `${r.modeloNome}\u0000${r.pergunta}`;
    const g = groups.get(key) ?? { modeloNome: r.modeloNome, pergunta: r.pergunta, reprovados: 0, avaliados: 0, taxa: 0 };
    g.reprovados += r.reprovados;
    g.avaliados += r.avaliados;
    groups.set(key, g);
  }
  return [...groups.values()]
    .filter((g) => g.reprovados > 0)
    .map((g) => ({ ...g, taxa: g.avaliados ? Math.round((g.reprovados / g.avaliados) * 100) : 0 }))
    .sort((a, b) => b.reprovados - a.reprovados || b.taxa - a.taxa || a.pergunta.localeCompare(b.pergunta, "pt-BR"))
    .slice(0, limit);
}

export type InspectionRecency = "em_dia" | "atencao" | "atrasada" | "sem_inspecao";

export interface ProjectLastInspection {
  projectId: number;
  projectName: string;
  dataInspecao: string | null;
  dias: number | null;
  situacao: InspectionRecency;
}

const diasEntre = (from: string, to: string) => Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000);

export function recencyOf(dias: number | null): InspectionRecency {
  if (dias === null) return "sem_inspecao";
  return dias <= INSPECTION_OK_DAYS ? "em_dia" : dias <= INSPECTION_STALE_DAYS ? "atencao" : "atrasada";
}

const RECENCY_ORDER: Record<InspectionRecency, number> = { sem_inspecao: 0, atrasada: 1, atencao: 2, em_dia: 3 };

/** Every site with the date of its last inspection, the ones that need an inspection first. */
export function lastInspectionByProject(
  projects: readonly { id: number; name: string }[],
  last: readonly LastInspectionRow[],
  today: string
): ProjectLastInspection[] {
  const latest = new Map<number, string>();
  for (const l of last) if (l.dataInspecao > (latest.get(l.projectId) ?? "")) latest.set(l.projectId, l.dataInspecao);
  return projects
    .map((p) => {
      const data = latest.get(p.id) ?? null;
      const dias = data ? Math.max(0, diasEntre(data, today)) : null;
      return { projectId: p.id, projectName: p.name, dataInspecao: data, dias, situacao: recencyOf(dias) };
    })
    .sort(
      (a, b) =>
        RECENCY_ORDER[a.situacao] - RECENCY_ORDER[b.situacao] ||
        (b.dias ?? 0) - (a.dias ?? 0) ||
        a.projectName.localeCompare(b.projectName, "pt-BR")
    );
}

export interface ProjectOmSummary {
  projectId: number;
  projectName: string;
  abertas: number; // in treatment and still within the deadline
  vencidas: number;
  encerradas: number;
}

/** Opportunities of one site (or all of them) as the board shows them. */
export function omIndicators(oms: readonly OmRow[], today: string, projectId?: number | null): NcIndicadores {
  return calcularIndicadoresNc(projectId ? oms.filter((o) => o.projectId === projectId) : [...oms], today);
}

/** Open, overdue and closed OMs per site; canceled ones do not count. Sites with the most overdue first. */
export function omByProject(oms: readonly OmRow[], today: string): ProjectOmSummary[] {
  const groups = new Map<number, ProjectOmSummary>();
  for (const o of oms) {
    const status = normalizeNcStatus(o.status);
    if (status === "cancelada") continue;
    const g = groups.get(o.projectId) ?? { projectId: o.projectId, projectName: o.projectName ?? `Obra nº ${o.projectId}`, abertas: 0, vencidas: 0, encerradas: 0 };
    if (status === "encerrada") g.encerradas++;
    else if (o.prazo < today) g.vencidas++;
    else g.abertas++;
    groups.set(o.projectId, g);
  }
  return [...groups.values()].sort(
    (a, b) => b.vencidas - a.vencidas || b.abertas - a.abertas || a.projectName.localeCompare(b.projectName, "pt-BR")
  );
}

export const COMPLIANCE_GOOD = 90;
export const COMPLIANCE_WARNING = 75;

/** Colour band of a compliance percentage; null (nothing evaluated) has no band. */
export function complianceTone(percentage: number | null): "bom" | "atencao" | "critico" | null {
  if (percentage === null) return null;
  return percentage >= COMPLIANCE_GOOD ? "bom" : percentage >= COMPLIANCE_WARNING ? "atencao" : "critico";
}

export interface LowComplianceSite {
  projectId: number;
  projectName: string;
  percentage: number;
  evaluated: number;
}

/** Sites below the target with enough evaluated items to mean something (a small sample proves nothing). */
export function lowComplianceSites(sites: readonly ProjectCompliance[], target: number, minItems: number): LowComplianceSite[] {
  return sites.flatMap((s) =>
    s.percentage !== null && s.percentage < target && s.evaluated >= minItems
      ? [{ projectId: s.projectId, projectName: s.projectName, percentage: s.percentage, evaluated: s.evaluated }]
      : []
  );
}

/** Questions that failed at least `min` times at the same site, the most frequent first. */
export function recurringFailures(rows: readonly FailingItemRow[], min: number): FailingItemRow[] {
  return rows.filter((r) => r.reprovados >= min).sort((a, b) => b.reprovados - a.reprovados || a.pergunta.localeCompare(b.pergunta, "pt-BR"));
}
