/**
 * Pure builders of the notices fired by events: tasks, OMs, APRs, accounts, reminders, quality alerts and
 * the weekly summary. Every function says who receives the notice; the managers are all active administrators.
 */

import { brDate, daysBetween, names, plural, type BoardTask, type NoticeDraft } from "./notifications.ts";

const TASK_LINK = "/espaco-trabalho";
const OM_LINK = "/dashboard/qualidade/nao-conformidades";
const INSPECTION_LINK = "/dashboard/qualidade/inspecoes";
const APR_LINK = "/apr";
const ADMIN_LINK = "/admin";

export const STALLED_DAYS = 7;
export const INSPECTION_ALERT_DAYS = 30;
export const COMPLIANCE_TARGET = 90; // % (the "bom" band of the dashboard)
export const COMPLIANCE_ALERT_MIN_ITEMS = 10; // fewer evaluated items than this is too small a sample
export const RECURRING_FAILURE_MIN = 3;

type Who = { id: number; name: string };
const others = (ids: readonly number[], except: number) => [...new Set(ids)].filter((id) => id !== except);
const quoted = (title: string) => `“${title}”`;

// --- tasks ---------------------------------------------------------------------------------------------

/** Task created for, or handed to, someone else: the new responsible is told. */
export function buildTaskAssignedNotice(task: Pick<BoardTask, "title" | "dueDate">, by: Who, assigneeId: number): NoticeDraft[] {
  if (assigneeId === by.id) return [];
  return [
    {
      usuarioId: assigneeId,
      tipo: "tarefa_atribuida",
      titulo: `${by.name} atribuiu uma tarefa a você`,
      texto: `${quoted(task.title)}${task.dueDate ? `, prazo em ${brDate(task.dueDate)}` : ""}`,
      link: TASK_LINK,
    },
  ];
}

export type TaskChange = { kind: "prazo"; from: string | null; to: string | null } | { kind: "reaberta" };

/** What changed on an existing task that is worth a notice: the deadline, or leaving "Feito!". */
export function detectTaskChanges(before: { stage: string; dueDate: string | null }, after: { stage: string; dueDate: string | null }): TaskChange[] {
  const changes: TaskChange[] = [];
  if ((before.dueDate ?? null) !== (after.dueDate ?? null)) changes.push({ kind: "prazo", from: before.dueDate ?? null, to: after.dueDate ?? null });
  if (before.stage === "done" && after.stage !== "done") changes.push({ kind: "reaberta" });
  return changes;
}

/** Deadline changed or task reopened: the responsible and the managers are told, except who did it. */
export function buildTaskChangeNotices(
  task: Pick<BoardTask, "title">,
  changes: readonly TaskChange[],
  by: Who,
  ownerId: number | null,
  managerIds: readonly number[]
): NoticeDraft[] {
  const recipients = others([...(ownerId ? [ownerId] : []), ...managerIds], by.id);
  return changes.flatMap((change) =>
    recipients.map((usuarioId) => ({
      usuarioId,
      tipo: "tarefa_alterada" as const,
      titulo: change.kind === "prazo" ? `Prazo alterado: ${quoted(task.title)}` : `Tarefa reaberta: ${quoted(task.title)}`,
      texto:
        change.kind === "prazo"
          ? `De ${change.from ? brDate(change.from) : "sem prazo"} para ${change.to ? brDate(change.to) : "sem prazo"}, por ${by.name}.`
          : `${by.name} tirou a tarefa de “Feito!”.`,
      link: TASK_LINK,
    }))
  );
}

/** A task removed by someone other than the responsible. */
export function buildTaskDeletedNotice(task: Pick<BoardTask, "title" | "collaboratorId">, by: Who): NoticeDraft[] {
  if (task.collaboratorId == null || task.collaboratorId === by.id) return [];
  return [
    { usuarioId: task.collaboratorId, tipo: "tarefa_excluida", titulo: `${by.name} excluiu uma tarefa sua`, texto: quoted(task.title), link: TASK_LINK },
  ];
}

export interface StalledTask {
  id: number;
  title: string;
  collaboratorId: number | null;
  collaborator: string;
  idleDays: number;
}

/** Open tasks that did not change column for a week: a summary to the responsible and one to the managers. */
export function buildStalledTaskNotices(stalled: readonly StalledTask[], managerIds: readonly number[]): NoticeDraft[] {
  const byOwner = new Map<number, StalledTask[]>();
  for (const t of stalled) if (t.collaboratorId != null) byOwner.set(t.collaboratorId, [...(byOwner.get(t.collaboratorId) ?? []), t]);
  const drafts: NoticeDraft[] = [];
  for (const [usuarioId, list] of byOwner) {
    const worst = [...list].sort((a, b) => b.idleDays - a.idleDays)[0];
    drafts.push({
      usuarioId,
      tipo: "tarefas_paradas",
      titulo: `Você tem ${plural(list.length, "tarefa parada", "tarefas paradas")} há ${STALLED_DAYS} dias ou mais`,
      texto: `A mais antiga: ${quoted(worst.title)}, sem mudar de coluna há ${worst.idleDays} dias.`,
      link: TASK_LINK,
      chave: "paradas-minhas",
    });
  }
  if (byOwner.size) {
    const rows = [...byOwner.values()].map((l) => `${l[0].collaborator} (${l.length})`);
    for (const usuarioId of managerIds) {
      drafts.push({
        usuarioId,
        tipo: "tarefas_paradas",
        titulo: `${plural(stalled.length, "tarefa parada", "tarefas paradas")} na equipe há ${STALLED_DAYS} dias ou mais`,
        texto: names(rows),
        link: TASK_LINK,
        chave: "paradas-equipe",
      });
    }
  }
  return drafts;
}

/** Open tasks due today or tomorrow, one summary per responsible, before they become late. */
export function buildDueSoonNotices(tasks: readonly BoardTask[], today: string): NoticeDraft[] {
  const groups = new Map<number, { today: number; tomorrow: number }>();
  for (const t of tasks) {
    if (t.stage === "done" || !t.dueDate || t.collaboratorId == null) continue;
    const away = daysBetween(today, t.dueDate);
    if (away !== 0 && away !== 1) continue;
    const g = groups.get(t.collaboratorId) ?? { today: 0, tomorrow: 0 };
    if (away === 0) g.today++;
    else g.tomorrow++;
    groups.set(t.collaboratorId, g);
  }
  return [...groups].map(([usuarioId, g]) => {
    const parts = [g.today ? `${plural(g.today, "vence hoje", "vencem hoje")}` : "", g.tomorrow ? `${plural(g.tomorrow, "vence amanhã", "vencem amanhã")}` : ""];
    return {
      usuarioId,
      tipo: "tarefas_vencendo" as const,
      titulo: `Tarefas perto do prazo`,
      texto: `${g.today + g.tomorrow === 1 ? "Uma tarefa" : "Tarefas"}: ${parts.filter(Boolean).join(" e ")}.`,
      link: TASK_LINK,
      chave: "vencendo-minhas",
    };
  });
}

// --- OMs -----------------------------------------------------------------------------------------------

export type OmEvent = "encerrada" | "reaberta" | "prazo_prorrogado";

const OM_EVENT_TITLE: Record<OmEvent, string> = {
  encerrada: "foi encerrada",
  reaberta: "teve o tratamento reaberto",
  prazo_prorrogado: "teve o prazo prorrogado",
};

/** Whoever registered the OM is told when it is closed, reopened or has its deadline extended. */
export function buildOmEventNotice(om: { numero: string; titulo: string }, event: OmEvent, by: Who, registeredById: number | null, detail?: string): NoticeDraft[] {
  if (registeredById == null || registeredById === by.id) return [];
  return [
    {
      usuarioId: registeredById,
      tipo: "om_atualizada",
      titulo: `A ${om.numero} ${OM_EVENT_TITLE[event]}`,
      texto: `${om.titulo} · por ${by.name}${detail ? `. ${detail}` : ""}`,
      link: OM_LINK,
    },
  ];
}

// --- quality alerts for the managers -------------------------------------------------------------------

export function buildInspectionOverdueNotices(sites: readonly { projectName: string; dias: number }[], managerIds: readonly number[]): NoticeDraft[] {
  if (!sites.length) return [];
  const texto = names(sites.map((s) => `${s.projectName} (${s.dias} dias)`));
  return managerIds.map((usuarioId) => ({
    usuarioId,
    tipo: "obras_sem_inspecao" as const,
    titulo: `${plural(sites.length, "obra", "obras")} sem inspeção há mais de ${INSPECTION_ALERT_DAYS} dias`,
    texto,
    link: INSPECTION_LINK,
    chave: "obras-sem-inspecao",
  }));
}

export function buildLowComplianceNotices(
  sites: readonly { projectName: string; percentage: number }[],
  managerIds: readonly number[],
  target = COMPLIANCE_TARGET
): NoticeDraft[] {
  if (!sites.length) return [];
  const texto = names(sites.map((s) => `${s.projectName} (${s.percentage}%)`));
  return managerIds.map((usuarioId) => ({
    usuarioId,
    tipo: "conformidade_baixa" as const,
    titulo: `${plural(sites.length, "obra", "obras")} com conformidade abaixo da meta de ${target}% neste mês`,
    texto,
    link: INSPECTION_LINK,
    chave: "conformidade-baixa",
  }));
}

export function buildRecurringFailureNotices(
  items: readonly { projectName: string; pergunta: string; reprovados: number }[],
  managerIds: readonly number[]
): NoticeDraft[] {
  if (!items.length) return [];
  const texto = names(items.map((i) => `${i.pergunta} — ${i.projectName} (${i.reprovados}×)`));
  return managerIds.map((usuarioId) => ({
    usuarioId,
    tipo: "itens_recorrentes" as const,
    titulo: `${plural(items.length, "item reprovou", "itens reprovaram")} ${RECURRING_FAILURE_MIN} vezes ou mais neste mês`,
    texto,
    link: INSPECTION_LINK,
    chave: "itens-recorrentes",
  }));
}

// --- APR -----------------------------------------------------------------------------------------------

/** APR sent for approval: the managers (administrators) are told, except the author. */
export function buildAprSubmittedNotices(apr: { codigo: string }, obra: string, by: Who, managerIds: readonly number[]): NoticeDraft[] {
  return others(managerIds, by.id).map((usuarioId) => ({
    usuarioId,
    tipo: "apr_enviada" as const,
    titulo: `APR ${apr.codigo} aguardando aprovação`,
    texto: `Enviada por ${by.name}${obra ? ` · ${obra}` : ""}.`,
    link: APR_LINK,
  }));
}

export function buildAprDecidedNotice(apr: { codigo: string }, decision: "aprovada" | "reprovada", by: Who, authorUserId: number | null, motivo?: string | null): NoticeDraft[] {
  if (authorUserId == null || authorUserId === by.id) return [];
  return [
    {
      usuarioId: authorUserId,
      tipo: "apr_decidida",
      titulo: `Sua APR ${apr.codigo} foi ${decision}`,
      texto: `Por ${by.name}${decision === "reprovada" && motivo?.trim() ? `. Motivo: ${motivo.trim()}` : ""}`,
      link: APR_LINK,
    },
  ];
}

// --- accounts ------------------------------------------------------------------------------------------

export function buildUserLockedNotices(user: Who, minutes: number, managerIds: readonly number[]): NoticeDraft[] {
  return managerIds.map((usuarioId) => ({
    usuarioId,
    tipo: "usuario_bloqueado" as const,
    titulo: `${user.name} foi bloqueado(a) por tentativas de login`,
    texto: `A conta fica bloqueada por ${minutes} minutos, ou até um administrador desbloquear.`,
    link: ADMIN_LINK,
  }));
}

export function buildUserAccountNotices(kind: "criado" | "desativado", user: Who, by: Who, managerIds: readonly number[]): NoticeDraft[] {
  return others(managerIds, by.id).map((usuarioId) => ({
    usuarioId,
    tipo: "usuario_conta" as const,
    titulo: kind === "criado" ? `Usuário criado: ${user.name}` : `Usuário desativado: ${user.name}`,
    texto: `Por ${by.name}.`,
    link: ADMIN_LINK,
  }));
}

// --- personal reminders --------------------------------------------------------------------------------

export interface DueReminder {
  id: number;
  title: string;
  date: string; // YYYY-MM-DD
  time: string | null; // HH:MM
  done: boolean;
}

/** Reminders of today that are not done and whose time has come (without time: all day). */
export function dueReminders<T extends DueReminder>(reminders: readonly T[], today: string, nowHHMM: string): T[] {
  return reminders.filter((r) => !r.done && r.date === today && (r.time === null || r.time <= nowHHMM));
}

export function buildReminderNotice(userId: number, reminder: Pick<DueReminder, "id" | "title" | "time">): NoticeDraft {
  return {
    usuarioId: userId,
    tipo: "lembrete",
    titulo: `Lembrete${reminder.time ? ` das ${reminder.time}` : " de hoje"}`,
    texto: reminder.title,
    link: "/espaco-trabalho",
    chave: `lembrete:${reminder.id}`,
    unica: true,
  };
}

// --- weekly summary ------------------------------------------------------------------------------------

const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/** Monday of the week that contains `date`. */
export function weekStart(date: string): string {
  const weekday = new Date(`${date}T12:00:00Z`).getUTCDay(); // 0 = Sunday
  return addDays(date, -((weekday + 6) % 7));
}

export const isFriday = (date: string) => new Date(`${date}T12:00:00Z`).getUTCDay() === 5;

export interface WeeklySummary {
  inicio: string;
  concluidas: number;
  atrasadas: number;
  omsRegistradas: number;
  omsAbertas: number;
  omsVencidas: number;
}

/** Numbers of the week (Monday until `today`) for the managers' Friday summary. */
export function summarizeWeek(
  tasks: readonly (Pick<BoardTask, "stage" | "dueDate"> & { stageChangedOn: string | null })[],
  oms: readonly { status: string; prazo: string; createdOn: string }[],
  today: string
): WeeklySummary {
  const inicio = weekStart(today);
  const inWeek = (day: string | null) => !!day && day >= inicio && day <= today;
  const emAberto = oms.filter((o) => !["encerrada", "resolvida", "cancelada"].includes(o.status));
  return {
    inicio,
    concluidas: tasks.filter((t) => t.stage === "done" && inWeek(t.stageChangedOn)).length,
    atrasadas: tasks.filter((t) => t.stage !== "done" && t.dueDate !== null && t.dueDate < today).length,
    omsRegistradas: oms.filter((o) => inWeek(o.createdOn)).length,
    omsAbertas: emAberto.length,
    omsVencidas: emAberto.filter((o) => o.prazo < today).length,
  };
}

export function buildWeeklySummaryNotices(summary: WeeklySummary, managerIds: readonly number[]): NoticeDraft[] {
  const texto = [
    `Tarefas concluídas: ${summary.concluidas}.`,
    `Tarefas atrasadas agora: ${summary.atrasadas}.`,
    `OMs registradas na semana: ${summary.omsRegistradas}.`,
    `OMs em aberto: ${summary.omsAbertas} (${summary.omsVencidas} vencidas).`,
  ].join(" ");
  return managerIds.map((usuarioId) => ({
    usuarioId,
    tipo: "resumo_semanal" as const,
    titulo: `Resumo da semana (a partir de ${brDate(summary.inicio)})`,
    texto,
    link: TASK_LINK,
    chave: `resumo-semanal:${summary.inicio}`,
    unica: true,
  }));
}

// --- weekly team report by e-mail ------------------------------------------------------------------------

const REPORT_LINK = "/admin/auditoria";

/** The Friday e-mail could not be sent: every manager is told why, and that the system tries again each day. */
export function buildWeeklyReportFailureNotices(friday: string, reason: string, managerIds: readonly number[]): NoticeDraft[] {
  return managerIds.map((usuarioId) => ({
    usuarioId,
    tipo: "relatorio_semanal" as const,
    titulo: "Relatório semanal não enviado",
    texto: `O relatório da sexta-feira, ${brDate(friday)}, não foi enviado: ${reason} O sistema tenta de novo todos os dias, às 8h, até a próxima sexta-feira.`,
    link: REPORT_LINK,
    chave: `relatorio-semanal:${friday}`,
  }));
}

/** The report that had failed was finally sent (replaces the failure notice while it is still unread). */
export function buildWeeklyReportRecoveredNotices(friday: string, managerIds: readonly number[]): NoticeDraft[] {
  return managerIds.map((usuarioId) => ({
    usuarioId,
    tipo: "relatorio_semanal" as const,
    titulo: "Relatório semanal enviado com atraso",
    texto: `O relatório da sexta-feira, ${brDate(friday)}, que não tinha sido enviado, foi enviado agora.`,
    link: REPORT_LINK,
    chave: `relatorio-semanal:${friday}`,
  }));
}

// --- system news (CHANGELOG) ----------------------------------------------------------------------------

/**
 * Releases dated before this day were published before the bell announced them, so they are not sent
 * (otherwise everyone would get the whole history at once). Releases published from here on are.
 */
export const NOVIDADES_A_PARTIR = "2026-12-03";

export interface ReleaseForNotice {
  data: string | null;
  nome?: string | null;
  naoLancado: boolean;
  secoes: readonly { titulo: string; itens: readonly string[] }[];
}

/** One notice per published release for each person; created only once (read or not). */
export function buildNovidadeNotices(userId: number, versoes: readonly ReleaseForNotice[]): NoticeDraft[] {
  return versoes
    .filter((v): v is ReleaseForNotice & { data: string } => v.data !== null && !v.naoLancado && v.data >= NOVIDADES_A_PARTIR)
    .map((v) => {
      const itens = v.secoes.flatMap((s) => s.itens);
      return {
        usuarioId: userId,
        tipo: "novidade",
        titulo: v.nome ? `Nova versão: ${v.nome}` : `Novidades de ${brDate(v.data)}`,
        texto: `Há ${plural(itens.length, "novidade", "novidades")} nesta atualização. Toque para ver.`,
        link: "/dashboard/novidades",
        chave: `novidade:${v.data}`,
        unica: true,
      };
    });
}

