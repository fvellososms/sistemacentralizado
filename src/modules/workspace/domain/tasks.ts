/**
 * Pure rules for the Workspace task board (kanban per collaborator).
 */

import { ACTIVITY_CATEGORIES, type Activity, NOTES_MAX_LENGTH, TEXT_MAX_LENGTH, isIsoDate, todayInSaoPaulo } from "./activities.ts";

export const TASK_STAGES = {
  todo: "A fazer",
  doing: "Fazendo",
  done: "Feito!",
} as const;

export type TaskStage = keyof typeof TASK_STAGES;

export const TASK_STAGE_ORDER = Object.keys(TASK_STAGES) as TaskStage[];
export const DEFAULT_TASK_CATEGORY = "Outras atividades";

export const RECURRENCE_FREQUENCIES = {
  weekly: "Semanal",
  monthly: "Mensal",
} as const;

export type RecurrenceFrequency = keyof typeof RECURRENCE_FREQUENCIES;

export const RECURRENCE_MAX_INTERVAL = 12;

/**
 * Repeat rule. weekly: every `interval` weeks, on the weekday of the due date.
 * monthly: every `interval` months, on `monthDay` (clamped to the last day of shorter months).
 */
export interface TaskRecurrence {
  frequency: RecurrenceFrequency;
  interval: number;
  monthDay?: number | null;
}

export interface TaskInput {
  title: string;
  company: string;
  collaboratorId: number; // system user responsible for the task
  collaborator?: string; // name, filled by the server from the user record
  category?: string;
  stage: TaskStage;
  dueDate?: string | null; // YYYY-MM-DD
  notes?: string | null;
  recurrence?: TaskRecurrence | null;
}

export interface Task {
  id: number;
  title: string;
  company: string;
  collaboratorId: number | null;
  collaborator: string;
  category: string;
  stage: TaskStage;
  dueDate: string | null;
  notes: string | null;
  recurrence: TaskRecurrence | null;
  stageChangedAt: string; // ISO timestamp of the last stage change
  createdAt: string;
}

export type TaskRecord = Pick<Task, "title" | "company" | "collaboratorId" | "collaborator" | "category" | "stage" | "dueDate" | "notes" | "recurrence">;
export type TaskErrors = Partial<Record<keyof TaskInput, string>>;

const shortText = (v: unknown) =>
  typeof v === "string" && v.trim().length > 0 && v.trim().length <= TEXT_MAX_LENGTH;

export function validateTask(input: Partial<TaskInput>): { isValid: boolean; errors: TaskErrors } {
  const errors: TaskErrors = {};
  const textError = `Até ${TEXT_MAX_LENGTH} caracteres.`;

  if (!shortText(input.title)) errors.title = `Informe a tarefa. ${textError}`;
  if (!shortText(input.company)) errors.company = `Informe a empresa. ${textError}`;
  if (!Number.isInteger(input.collaboratorId) || input.collaboratorId! <= 0) errors.collaboratorId = "Selecione o colaborador.";
  if (!input.stage || !(input.stage in TASK_STAGES)) errors.stage = "Etapa inválida.";
  if (!(ACTIVITY_CATEGORIES as readonly string[]).includes(input.category || DEFAULT_TASK_CATEGORY))
    errors.category = "Selecione um tipo de serviço.";
  if (input.dueDate && !isIsoDate(input.dueDate)) errors.dueDate = "Informe um prazo válido.";
  if ((input.notes ?? "").length > NOTES_MAX_LENGTH)
    errors.notes = "A observação deve ter até 2.000 caracteres.";

  const r = input.recurrence;
  if (r) {
    if (!(r.frequency in RECURRENCE_FREQUENCIES)) errors.recurrence = "Frequência de repetição inválida.";
    else if (!Number.isInteger(r.interval) || r.interval < 1 || r.interval > RECURRENCE_MAX_INTERVAL)
      errors.recurrence = `O intervalo deve ser de 1 a ${RECURRENCE_MAX_INTERVAL}.`;
    else if (r.frequency === "monthly" && (!Number.isInteger(r.monthDay) || r.monthDay! < 1 || r.monthDay! > 31))
      errors.recurrence = "Informe o dia do mês (1 a 31).";
    else if (!input.dueDate) errors.recurrence = "Informe o prazo para repetir a tarefa.";
  }

  return { isValid: Object.keys(errors).length === 0, errors };
}

const pad = (n: number) => String(n).padStart(2, "0");

function monthOccurrence(year: number, monthIndex: number, day: number): string {
  const y = year + Math.floor(monthIndex / 12);
  const m = ((monthIndex % 12) + 12) % 12;
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return `${y}-${pad(m + 1)}-${pad(Math.min(day, last))}`;
}

/**
 * Next due date after `from` (YYYY-MM-DD) following the rule. Occurrences that are not
 * after `today` are skipped, so a task finished long after its deadline does not reappear already late.
 */
export function nextOccurrence(rule: TaskRecurrence, from: string, today: string): string {
  let current = from;
  for (let i = 0; i < 1000; i++) {
    if (rule.frequency === "weekly") {
      const d = new Date(Date.parse(`${current}T12:00:00Z`) + rule.interval * 7 * 86_400_000);
      current = d.toISOString().slice(0, 10);
    } else {
      const year = Number(current.slice(0, 4));
      const month = Number(current.slice(5, 7)) - 1;
      current = monthOccurrence(year, month + rule.interval, rule.monthDay || Number(current.slice(8, 10)));
    }
    if (current > today) return current;
  }
  return current;
}

/** Record for the next occurrence of a recurring task that was just completed (back to "todo"). */
export function nextRecurringTask(task: Task, today: string): TaskRecord | null {
  if (!task.recurrence || !task.dueDate) return null;
  return {
    title: task.title,
    company: task.company,
    collaboratorId: task.collaboratorId,
    collaborator: task.collaborator,
    category: task.category,
    stage: "todo",
    dueDate: nextOccurrence(task.recurrence, task.dueDate, today),
    notes: task.notes,
    recurrence: task.recurrence,
  };
}

/** Human summary, e.g. "A cada 2 semanas" or "Todo dia 15 do mês". */
export function describeRecurrence(r: TaskRecurrence | null | undefined): string {
  if (!r) return "";
  if (r.frequency === "weekly") return r.interval === 1 ? "Toda semana" : `A cada ${r.interval} semanas`;
  const day = r.monthDay ? `dia ${r.monthDay}` : "";
  return r.interval === 1 ? `Todo mês, ${day}`.replace(/, $/, "") : `A cada ${r.interval} meses, ${day}`.replace(/, $/, "");
}

/** Trims texts and fills defaults. Call after `validateTask`, with the name of the selected user. */
export function normalizeTask(input: TaskInput, collaboratorName: string): TaskRecord {
  return {
    title: input.title.trim(),
    company: input.company.trim(),
    collaboratorId: input.collaboratorId,
    collaborator: collaboratorName.trim(),
    category: input.category || DEFAULT_TASK_CATEGORY,
    stage: input.stage,
    dueDate: input.dueDate || null,
    notes: input.notes?.trim() || null,
    recurrence: input.recurrence
      ? {
          frequency: input.recurrence.frequency,
          interval: input.recurrence.interval,
          monthDay: input.recurrence.frequency === "monthly" ? input.recurrence.monthDay ?? null : null,
        }
      : null,
  };
}

/**
 * A task is delegated when someone assigns it to another person: on creation the responsible
 * is not the author; on edit the responsible changed to someone other than the editor.
 */
export function isDelegation(actorId: number, previousCollaboratorId: number | null | undefined, collaboratorId: number): boolean {
  if (collaboratorId === actorId) return false;
  return previousCollaboratorId === undefined || previousCollaboratorId !== collaboratorId;
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000);
}

/** Days a finished task stays on the board after its deadline. */
export const ARCHIVE_AFTER_DAYS = 3;

/** Day (São Paulo) of the last stage change: for a finished task, when it was finished. */
function stageChangedOn(task: Pick<Task, "stageChangedAt">): string | null {
  return task.stageChangedAt ? todayInSaoPaulo(new Date(task.stageChangedAt)) : null;
}

/**
 * Archived tasks leave the board but keep counting in the statistics. Only finished tasks with a
 * deadline are archived, `ARCHIVE_AFTER_DAYS` after the deadline; one finished late counts from the
 * day it was finished, so it does not vanish the moment it is marked as done.
 */
export function isArchived(task: Pick<Task, "stage" | "dueDate" | "stageChangedAt">, today: string): boolean {
  if (task.stage !== "done" || !task.dueDate) return false;
  const finished = stageChangedOn(task) ?? task.dueDate;
  const reference = finished > task.dueDate ? finished : task.dueDate;
  return daysBetween(reference, today) >= ARCHIVE_AFTER_DAYS;
}

/** "late" when the deadline passed and the task is not done; "met" when it passed already done. */
export function deadlineState(task: Pick<Task, "dueDate" | "stage">, today: string): "late" | "met" | null {
  if (!task.dueDate || task.dueDate >= today) return null;
  return task.stage === "done" ? "met" : "late";
}

export interface TaskStatsRow extends Record<TaskStage, number> {
  name: string;
  late: number;
  total: number;
  donePercent: number;
}

/** Tasks per stage grouped by `key`, with late count and completion rate; largest groups first. */
export function taskStats(
  tasks: Task[],
  key: "collaborator" | "company" | "category",
  today: string
): TaskStatsRow[] {
  const groups = new Map<string, TaskStatsRow>();
  for (const t of tasks) {
    if (!(t.stage in TASK_STAGES)) continue;
    const name = t[key] || DEFAULT_TASK_CATEGORY;
    const g = groups.get(name) ?? { name, todo: 0, doing: 0, done: 0, late: 0, total: 0, donePercent: 0 };
    g[t.stage]++;
    g.total++;
    if (deadlineState(t, today) === "late") g.late++;
    groups.set(name, g);
  }
  return [...groups.values()]
    .map((g) => ({ ...g, donePercent: Math.round((g.done / g.total) * 100) }))
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, "pt-BR"));
}

/** Open tasks whose stage has not changed for at least `minDays`, longest idle first. */
export function stalledTasks(tasks: Task[], minDays: number, today: string): (Task & { idleDays: number })[] {
  return tasks
    .filter((t) => t.stage !== "done")
    .map((t) => ({ ...t, idleDays: daysBetween((t.stageChangedAt || t.createdAt || today).slice(0, 10), today) }))
    .filter((t) => t.idleDays >= minDays)
    .sort((a, b) => b.idleDays - a.idleDays);
}

export interface KanbanLane {
  collaborator: string;
  stages: Record<TaskStage, Task[]>;
}

/** One lane per collaborator (alphabetical), optionally restricted to one company. */
export function kanbanLanes(tasks: Task[], company?: string): KanbanLane[] {
  const lanes = new Map<string, KanbanLane>();
  for (const t of tasks) {
    if (company && t.company !== company) continue;
    if (!(t.stage in TASK_STAGES)) continue;
    const lane = lanes.get(t.collaborator) ?? { collaborator: t.collaborator, stages: { todo: [], doing: [], done: [] } };
    lane.stages[t.stage].push(t);
    lanes.set(t.collaborator, lane);
  }
  return [...lanes.values()].sort((a, b) => a.collaborator.localeCompare(b.collaborator, "pt-BR"));
}

export const laneTotal = (lane: KanbanLane) => TASK_STAGE_ORDER.reduce((n, s) => n + lane.stages[s].length, 0);

/**
 * Phone list: the cards of one stage, for one collaborator or for everyone, the nearest deadline first
 * (late ones on top) and the tasks without a deadline last.
 */
export function stageCards(lanes: KanbanLane[], stage: TaskStage, collaborator?: string): Task[] {
  return lanes
    .filter((l) => !collaborator || l.collaborator === collaborator)
    .flatMap((l) => l.stages[stage])
    .sort((a, b) => {
      if (a.dueDate !== b.dueDate) return a.dueDate === null ? 1 : b.dueDate === null ? -1 : a.dueDate < b.dueDate ? -1 : 1;
      return a.title.localeCompare(b.title, "pt-BR");
    });
}

/** Default idle time (days) for a task to count as stalled. */
export const STALLED_TASK_DAYS = 7;

export interface TaskBoardSummary {
  total: number;
  open: number; // not done
  late: number; // deadline passed and not done
  stalled: number; // open and idle for at least `stalledDays`
  done: number;
}

export function summarizeTaskBoard(tasks: Task[], today: string, stalledDays = STALLED_TASK_DAYS): TaskBoardSummary {
  const open = tasks.filter((t) => t.stage !== "done");
  return {
    total: tasks.length,
    open: open.length,
    late: open.filter((t) => deadlineState(t, today) === "late").length,
    stalled: stalledTasks(open, stalledDays, today).length,
    done: tasks.length - open.length,
  };
}

/**
 * A task of the board shown as a manual activity (read-only mirror, one unit per task).
 * Open tasks past their deadline are "overdue"; finished ones are "completed".
 * The id is negative so it never collides with a stored activity.
 */
export function taskToActivity(task: Task, today: string): Activity {
  const status: Activity["status"] =
    task.stage === "done" ? "completed" : task.dueDate && task.dueDate < today ? "overdue" : "pending";
  return {
    id: -task.id,
    source: "manual",
    externalId: null,
    occurredOn: task.dueDate ?? task.createdAt.slice(0, 10),
    company: task.company,
    collaboratorId: task.collaboratorId,
    collaborator: task.collaborator,
    category: task.category,
    eventCode: null,
    quantity: 1,
    submittedQuantity: 0,
    status,
    notes: task.notes,
    projectId: null,
    projectName: null,
    visitType: null,
    objective: null,
    photoCount: 0,
    taskId: task.id,
    taskTitle: task.title,
  };
}

export interface RdoTaskSource {
  rdoNumber: number;
  date: string; // YYYY-MM-DD
  projectName: string;
  company: string;
  collaboratorId: number;
  collaborator: string;
  generatedOn: string; // YYYY-MM-DD: day the RDO was saved on the site, used as the deadline
}

/** Task already finished (stage "done") that records an RDO filled in by the collaborator. */
export function rdoTaskRecord(rdo: RdoTaskSource): TaskRecord {
  const [y, m, d] = rdo.date.split("-");
  const title = `RDO nº ${rdo.rdoNumber} — ${rdo.projectName} (${d}/${m}/${y})`;
  return {
    title: title.length > TEXT_MAX_LENGTH ? `${title.slice(0, TEXT_MAX_LENGTH - 1)}…` : title,
    company: rdo.company.trim().slice(0, TEXT_MAX_LENGTH),
    collaboratorId: rdo.collaboratorId,
    collaborator: rdo.collaborator,
    category: "RDO",
    stage: "done",
    dueDate: rdo.generatedOn,
    notes: null,
    recurrence: null,
  };
}

/** Statistics are cut in consecutive windows of 30 days counted from this date. */
export const STATS_PERIOD_ANCHOR = "2026-11-05";
export const STATS_PERIOD_DAYS = 30;

export interface StatsPeriod {
  start: string; // YYYY-MM-DD, inclusive
  end: string; // YYYY-MM-DD, inclusive
}

const addDays = (date: string, days: number) =>
  new Date(Date.parse(`${date}T12:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

/** Window that contains `date`; dates before the anchor fall in the windows counted backwards. */
export function statsPeriodOf(date: string): StatsPeriod {
  const index = Math.floor(daysBetween(STATS_PERIOD_ANCHOR, date) / STATS_PERIOD_DAYS);
  const start = addDays(STATS_PERIOD_ANCHOR, index * STATS_PERIOD_DAYS);
  return { start, end: addDays(start, STATS_PERIOD_DAYS - 1) };
}

/** Windows from the current one back to the oldest finished task, newest first. */
export function statsPeriods(tasks: Task[], today: string): StatsPeriod[] {
  const oldest = tasks.reduce((min, t) => {
    const finished = t.stage === "done" ? stageChangedOn(t) : null;
    return finished && finished < min ? finished : min;
  }, today);
  const first = statsPeriodOf(oldest).start;
  const periods: StatsPeriod[] = [];
  for (let p = statsPeriodOf(today); p.start >= first; p = statsPeriodOf(addDays(p.start, -1))) periods.push(p);
  return periods;
}

/**
 * Tasks that count in a window, archived ones included: finished tasks belong to the window in which
 * they were finished; open tasks only to the current window, since they are still pending today.
 */
export function tasksInPeriod(tasks: Task[], period: StatsPeriod, today: string): Task[] {
  const inside = (date: string) => date >= period.start && date <= period.end;
  return tasks.filter((t) => {
    if (t.stage !== "done") return inside(today);
    const finished = stageChangedOn(t);
    return !!finished && inside(finished);
  });
}
