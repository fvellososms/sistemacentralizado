/**
 * Weekly delivery report of the team (pure): the week goes from Monday until the moment the report is
 * issued (Friday morning). Everything is calculated "as of" that moment from the dates kept in the records,
 * so the same report can be rebuilt for a past week and compared with the weeks before it.
 */

export interface TaskData {
  title: string;
  collaborator: string;
  stage: string; // todo, doing, done
  dueDate: string | null; // YYYY-MM-DD
  createdAt: string; // ISO
  doneAt: string | null; // ISO moment the task reached "done"; null while open
}

export interface OmData {
  title: string;
  responsible: string;
  status: string;
  prazo: string; // YYYY-MM-DD
  createdAt: string; // ISO
  closedAt: string | null; // ISO
}

export interface EsoData {
  collaborator: string;
  title: string; // category and event code, as shown in the system
  status: string; // completed, pending, overdue
  occurredOn: string; // YYYY-MM-DD
}

export interface ReportData {
  tasks: readonly TaskData[];
  oms: readonly OmData[];
  eso: readonly EsoData[];
}

const DAY = 86_400_000;
const CLOSED_OM = ["encerrada", "resolvida", "cancelada"];

/** São Paulo has no daylight saving time since 2019, so its offset is a fixed -03:00. */
export const brtMoment = (date: string, time = "00:00:00") => new Date(`${date}T${time}-03:00`);

export function brtDate(moment: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(moment);
}

const shiftDate = (date: string, days: number) => new Date(Date.parse(`${date}T12:00:00Z`) + days * DAY).toISOString().slice(0, 10);
const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / DAY);

export interface Window {
  startDate: string; // Monday
  endDate: string; // day of the report
  start: Date;
  end: Date; // the moment of the report
}

export function weekWindow(asOf: Date): Window {
  const endDate = brtDate(asOf);
  const weekday = new Date(`${endDate}T12:00:00Z`).getUTCDay(); // 0 = Sunday
  const startDate = shiftDate(endDate, -((weekday + 6) % 7));
  return { startDate, endDate, start: brtMoment(startDate), end: asOf };
}

const at = (iso: string | null) => (iso ? Date.parse(iso) : Number.NaN);
const within = (iso: string | null, w: Window) => at(iso) > w.start.getTime() - 1 && at(iso) <= w.end.getTime();
const doneBy = (t: TaskData, moment: Date) => t.doneAt !== null && at(t.doneAt) <= moment.getTime();
const existed = (createdAt: string, moment: Date) => at(createdAt) <= moment.getTime();

/** Tasks that were not finished by `asOf` although their deadline was before that day. */
export function lateTasks(tasks: readonly TaskData[], asOf: Date): TaskData[] {
  const today = brtDate(asOf);
  return tasks.filter((t) => existed(t.createdAt, asOf) && !doneBy(t, asOf) && t.dueDate !== null && t.dueDate < today);
}

function openOms(oms: readonly OmData[], asOf: Date): OmData[] {
  return oms.filter((o) => existed(o.createdAt, asOf) && o.status !== "cancelada" && !(o.closedAt && at(o.closedAt) <= asOf.getTime()));
}

export function lateOms(oms: readonly OmData[], asOf: Date): OmData[] {
  const today = brtDate(asOf);
  return openOms(oms, asOf).filter((o) => o.prazo < today && !CLOSED_OM.includes(o.status));
}

/** ESO records keep only their current status, so this counts what is overdue now and already due at `asOf`. */
export const lateEso = (eso: readonly EsoData[], asOf: Date) => eso.filter((e) => e.status === "overdue" && e.occurredOn <= brtDate(asOf));

export interface WeekNumbers {
  completed: number;
  completedLate: number; // finished after the deadline
  lateTasks: number;
  onTimeRate: number | null; // % of the finished tasks that met the deadline
  omsRegistered: number;
  omsClosed: number;
  omsOpen: number;
  omsLate: number;
}

export function weekNumbers(data: ReportData, asOf: Date): WeekNumbers {
  const w = weekWindow(asOf);
  const completed = data.tasks.filter((t) => within(t.doneAt, w));
  const completedLate = completed.filter((t) => t.dueDate !== null && brtDate(new Date(t.doneAt!)) > t.dueDate).length;
  return {
    completed: completed.length,
    completedLate,
    lateTasks: lateTasks(data.tasks, asOf).length,
    onTimeRate: completed.length ? Math.round(((completed.length - completedLate) / completed.length) * 100) : null,
    omsRegistered: data.oms.filter((o) => within(o.createdAt, w)).length,
    omsClosed: data.oms.filter((o) => within(o.closedAt, w)).length,
    omsOpen: openOms(data.oms, asOf).length,
    omsLate: lateOms(data.oms, asOf).length,
  };
}

export interface ComparisonItem {
  label: string;
  current: number;
  average: number; // per week, over the previous four weeks
}

export const COMPARED_WEEKS = 4;

const round1 = (n: number) => Math.round(n * 10) / 10;

export function compareWithPreviousMonth(data: ReportData, asOf: Date): ComparisonItem[] {
  const previous = Array.from({ length: COMPARED_WEEKS }, (_, i) => weekNumbers(data, new Date(asOf.getTime() - (i + 1) * 7 * DAY)));
  const now = weekNumbers(data, asOf);
  const mean = (pick: (n: WeekNumbers) => number) => round1(previous.reduce((sum, n) => sum + pick(n), 0) / COMPARED_WEEKS);
  return [
    { label: "Tarefas concluídas", current: now.completed, average: mean((n) => n.completed) },
    { label: "Tarefas atrasadas", current: now.lateTasks, average: mean((n) => n.lateTasks) },
    { label: "OMs registradas", current: now.omsRegistered, average: mean((n) => n.omsRegistered) },
    { label: "OMs encerradas", current: now.omsClosed, average: mean((n) => n.omsClosed) },
    { label: "OMs vencidas", current: now.omsLate, average: mean((n) => n.omsLate) },
  ];
}

export interface LateItem {
  title: string;
  deadline: string;
  days: number;
}

export interface PersonRow {
  name: string;
  completed: number;
  lateTasks: LateItem[];
  lateOms: LateItem[];
  lateEso: LateItem[];
}

const keyOf = (name: string) => name.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

/** One row per person, with the late items named. The most delayed person comes first. */
export function peopleRows(data: ReportData, asOf: Date): PersonRow[] {
  const w = weekWindow(asOf);
  const today = w.endDate;
  const people = new Map<string, PersonRow>();
  const row = (name: string) => {
    const key = keyOf(name) || "sem responsável";
    if (!people.has(key)) people.set(key, { name: name.trim() || "Sem responsável", completed: 0, lateTasks: [], lateOms: [], lateEso: [] });
    return people.get(key)!;
  };
  const item = (title: string, deadline: string): LateItem => ({ title, deadline, days: daysBetween(deadline, today) });

  for (const t of data.tasks) if (within(t.doneAt, w)) row(t.collaborator).completed++;
  for (const t of lateTasks(data.tasks, asOf)) row(t.collaborator).lateTasks.push(item(t.title, t.dueDate!));
  for (const o of lateOms(data.oms, asOf)) row(o.responsible).lateOms.push(item(o.title, o.prazo));
  for (const e of lateEso(data.eso, asOf)) row(e.collaborator).lateEso.push(item(e.title, e.occurredOn));

  const worst = (r: PersonRow) => Math.max(0, ...[...r.lateTasks, ...r.lateOms, ...r.lateEso].map((i) => i.days));
  const total = (r: PersonRow) => r.lateTasks.length + r.lateOms.length + r.lateEso.length;
  for (const r of people.values()) for (const list of [r.lateTasks, r.lateOms, r.lateEso]) list.sort((a, b) => b.days - a.days);
  return [...people.values()].sort((a, b) => worst(b) - worst(a) || total(b) - total(a) || a.name.localeCompare(b.name, "pt-BR"));
}

export interface WeeklyReport {
  window: Window;
  numbers: WeekNumbers;
  lateEso: number;
  comparison: ComparisonItem[];
  people: PersonRow[];
}

export function buildWeeklyReport(data: ReportData, asOf: Date): WeeklyReport {
  return {
    window: weekWindow(asOf),
    numbers: weekNumbers(data, asOf),
    lateEso: lateEso(data.eso, asOf).length,
    comparison: compareWithPreviousMonth(data, asOf),
    people: peopleRows(data, asOf),
  };
}
