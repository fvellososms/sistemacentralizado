/**
 * Pure rules of the notifications shown in the bell: what each notice says, who receives it,
 * and the manager alerts (finished tasks, late tasks, collaborators who stopped using the board).
 */

export const NOTIFICATION_TYPES = {
  mencao: "Menção",
  comentario: "Comentário",
  om_gerada: "OM gerada",
  tarefa_concluida: "Tarefa concluída",
  tarefa_atribuida: "Tarefa atribuída",
  tarefa_alterada: "Tarefa alterada",
  tarefa_excluida: "Tarefa excluída",
  tarefas_paradas: "Tarefas paradas",
  tarefas_vencendo: "Tarefas vencendo",
  om_atualizada: "OM atualizada",
  obras_sem_inspecao: "Obras sem inspeção",
  conformidade_baixa: "Conformidade baixa",
  itens_recorrentes: "Itens que reprovam repetidamente",
  apr_enviada: "APR enviada",
  apr_decidida: "APR aprovada ou reprovada",
  usuario_bloqueado: "Usuário bloqueado",
  usuario_conta: "Conta de usuário",
  lembrete: "Lembrete",
  resumo_semanal: "Resumo semanal",
  relatorio_semanal: "Relatório semanal da equipe",
  tarefas_atrasadas: "Tarefas atrasadas",
  sem_tarefas: "Sem tarefas no quadro",
  novidade: "Novidade do sistema",
} as const;

export type NotificationType = keyof typeof NOTIFICATION_TYPES;

/** Read notices are deleted after this many days (the bell tells the user). */
export const PURGE_READ_AFTER_DAYS = 60;
export const PURGE_NOTICE = `Avisos lidos há mais de ${PURGE_READ_AFTER_DAYS} dias são apagados automaticamente.`;

export const NOTICE_TITLE_MAX = 180;
export const NOTICE_TEXT_MAX = 1000;
/** A collaborator with no task added for this many days is reported to the managers. */
export const IDLE_DAYS = 7;
const LIST_NAMES_MAX = 6;

export interface NoticeDraft {
  usuarioId: number;
  tipo: NotificationType;
  titulo: string;
  texto: string;
  link: string | null;
  /** Summaries: while unread, the notice with the same key is updated instead of repeated. */
  chave?: string | null;
  /** With a key: created only once, however many times it is generated (even after it was read). */
  unica?: boolean;
}

export interface Notice {
  id: number;
  tipo: string;
  titulo: string;
  texto: string;
  link: string | null;
  lida: boolean;
  createdAt: string;
}

export const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);

/** Trims texts to what the table accepts. */
export function normalizeDraft(draft: NoticeDraft): NoticeDraft {
  return {
    ...draft,
    titulo: clip(draft.titulo.trim(), NOTICE_TITLE_MAX),
    texto: clip(draft.texto.trim(), NOTICE_TEXT_MAX),
    link: draft.link && draft.link.startsWith("/") && !draft.link.startsWith("//") ? draft.link.slice(0, 255) : null,
  };
}

/** One notice per person and key; the last one wins. Notices without key are all kept. */
export function dedupeDrafts(drafts: readonly NoticeDraft[]): NoticeDraft[] {
  const byKey = new Map<string, NoticeDraft>();
  const plain: NoticeDraft[] = [];
  for (const d of drafts) {
    if (d.chave) byKey.set(`${d.usuarioId}|${d.chave}`, d);
    else plain.push(d);
  }
  return [...plain, ...byKey.values()];
}

export interface TeamUser {
  id: number;
  name: string;
  active: boolean;
  accessLevel: string;
  createdOn: string; // YYYY-MM-DD
}

/** Managers are the active administrators. */
export const selectManagerIds = (users: readonly TeamUser[]): number[] =>
  users.filter((u) => u.active && u.accessLevel === "admin").map((u) => u.id);

export interface BoardTask {
  id: number;
  title: string;
  collaboratorId: number | null;
  collaborator: string;
  stage: string;
  dueDate: string | null;
  createdAt: string; // ISO
}

const TASK_LINK = "/espaco-trabalho";
export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export const brDate = (iso: string) => iso.split("-").reverse().join("/");

export const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000);

export const names = (list: string[]) =>
  list.length > LIST_NAMES_MAX ? `${list.slice(0, LIST_NAMES_MAX).join(", ")} e mais ${list.length - LIST_NAMES_MAX}` : list.join(", ");

/**
 * A finished task is reported to the managers. What counts is the collaborator the task belongs to, whether
 * they finished it on the board or the system did (RDO, inspection, APR, OM closed). Nothing is sent when
 * that collaborator is a manager, and a manager never gets a notice about their own task.
 */
export function buildTaskCompletedNotices(
  task: Pick<BoardTask, "id" | "title" | "collaborator" | "collaboratorId">,
  owner: { accessLevel: string } | null,
  managerIds: readonly number[],
  how: { by?: { id: number; name: string } | null; system?: boolean } = {}
): NoticeDraft[] {
  if (owner?.accessLevel === "admin") return [];
  const extra = how.system
    ? " (registrada automaticamente pelo sistema)"
    : how.by && how.by.id !== task.collaboratorId
      ? ` (concluída por ${how.by.name})`
      : "";
  return managerIds
    .filter((id) => id !== task.collaboratorId)
    .map((usuarioId) => ({
      usuarioId,
      tipo: "tarefa_concluida" as const,
      titulo: `${task.collaborator || "Um colaborador"} concluiu uma tarefa`,
      texto: `“${task.title}”${extra}`,
      link: TASK_LINK,
    }));
}

export interface LateGroup {
  collaboratorId: number;
  collaborator: string;
  tasks: Pick<BoardTask, "id" | "title" | "dueDate">[];
}

/** Open tasks past their deadline, grouped by the person responsible (most late tasks first). */
export function lateTasksByCollaborator(tasks: readonly BoardTask[], today: string): LateGroup[] {
  const groups = new Map<number, LateGroup>();
  for (const t of tasks) {
    if (t.stage === "done" || !t.dueDate || t.dueDate >= today || t.collaboratorId == null) continue;
    const g = groups.get(t.collaboratorId) ?? { collaboratorId: t.collaboratorId, collaborator: t.collaborator, tasks: [] };
    g.tasks.push({ id: t.id, title: t.title, dueDate: t.dueDate });
    groups.set(t.collaboratorId, g);
  }
  return [...groups.values()]
    .map((g) => ({ ...g, tasks: g.tasks.sort((a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? "")) }))
    .sort((a, b) => b.tasks.length - a.tasks.length || a.collaborator.localeCompare(b.collaborator, "pt-BR"));
}

/** One summary for each person with late tasks, and one for each manager listing everybody. */
export function buildLateTaskNotices(groups: readonly LateGroup[], managerIds: readonly number[], today: string): NoticeDraft[] {
  const drafts: NoticeDraft[] = groups.map((g) => {
    const oldest = g.tasks[0];
    return {
      usuarioId: g.collaboratorId,
      tipo: "tarefas_atrasadas",
      titulo: `Você tem ${plural(g.tasks.length, "tarefa atrasada", "tarefas atrasadas")}`,
      texto: `A mais antiga: “${oldest.title}”, com prazo em ${(oldest.dueDate ?? today).split("-").reverse().join("/")}.`,
      link: TASK_LINK,
      chave: "atrasadas-minhas",
    };
  });
  if (groups.length) {
    const total = groups.reduce((n, g) => n + g.tasks.length, 0);
    for (const usuarioId of managerIds) {
      drafts.push({
        usuarioId,
        tipo: "tarefas_atrasadas",
        titulo: `${plural(total, "tarefa fora do prazo", "tarefas fora do prazo")} na equipe`,
        texto: names(groups.map((g) => `${g.collaborator} (${g.tasks.length})`)),
        link: TASK_LINK,
        chave: "atrasadas-equipe",
      });
    }
  }
  return drafts;
}

export interface IdleCollaborator {
  id: number;
  name: string;
  /** Days since the last task was added; null when the person never had one. */
  daysIdle: number | null;
}

/**
 * Active collaborators (not managers) whose account is older than `minDays` and who have had no task
 * added to the board for `minDays` or more. The date of the last task is when it was created.
 */
export function findIdleCollaborators(
  users: readonly TeamUser[],
  tasks: readonly Pick<BoardTask, "collaboratorId" | "createdAt">[],
  today: string,
  minDays = IDLE_DAYS
): IdleCollaborator[] {
  const lastTask = new Map<number, string>();
  for (const t of tasks) {
    if (t.collaboratorId == null) continue;
    const day = t.createdAt.slice(0, 10);
    if (day > (lastTask.get(t.collaboratorId) ?? "")) lastTask.set(t.collaboratorId, day);
  }
  const idle: IdleCollaborator[] = [];
  for (const u of users) {
    if (!u.active || u.accessLevel === "admin" || daysBetween(u.createdOn, today) < minDays) continue;
    const last = lastTask.get(u.id);
    const days = last ? daysBetween(last, today) : null;
    if (days === null || days >= minDays) idle.push({ id: u.id, name: u.name, daysIdle: days });
  }
  return idle.sort((a, b) => (b.daysIdle ?? Infinity) - (a.daysIdle ?? Infinity) || a.name.localeCompare(b.name, "pt-BR"));
}

export function buildIdleCollaboratorNotices(idle: readonly IdleCollaborator[], managerIds: readonly number[]): NoticeDraft[] {
  if (!idle.length) return [];
  const texto = names(idle.map((p) => `${p.name} (${p.daysIdle === null ? "nunca adicionou" : `${p.daysIdle} dias`})`));
  return managerIds.map((usuarioId) => ({
    usuarioId,
    tipo: "sem_tarefas" as const,
    titulo: `${plural(idle.length, "colaborador", "colaboradores")} sem tarefas no quadro há mais de ${IDLE_DAYS} dias`,
    texto,
    link: TASK_LINK,
    chave: "sem-tarefas",
  }));
}
