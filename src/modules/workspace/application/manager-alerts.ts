import { notify } from "@/modules/notifications/application/notifications";
import {
  buildIdleCollaboratorNotices,
  buildLateTaskNotices,
  buildTaskCompletedNotices,
  findIdleCollaborators,
  lateTasksByCollaborator,
  selectManagerIds,
  type TeamUser,
} from "@/modules/notifications/domain/notifications";
import {
  STALLED_DAYS,
  buildDueSoonNotices,
  buildReminderNotice,
  buildStalledTaskNotices,
  buildTaskAssignedNotice,
  buildTaskChangeNotices,
  buildTaskDeletedNotice,
  dueReminders,
  type TaskChange,
} from "@/modules/notifications/domain/triggers";
import { defaultUserRepository, type UserRepository } from "@/modules/users/infrastructure/user-repository";
import { todayInSaoPaulo } from "../domain/activities";
import { stalledTasks, type Task } from "../domain/tasks";
import { reminderRepository } from "../infrastructure/reminder-repository";
import { defaultTaskRepository, type TaskRepository } from "../infrastructure/task-repository";

type Actor = { id: number; name: string };
type TaskRef = Pick<Task, "id" | "title" | "collaborator" | "collaboratorId">;

async function loadTeam(users: UserRepository): Promise<TeamUser[]> {
  return (await users.list()).map((u) => ({
    id: u.id,
    name: u.name,
    active: u.active,
    accessLevel: u.accessLevel,
    createdOn: todayInSaoPaulo(u.createdAt),
  }));
}

/** Runs a notice step. Never throws: notices are secondary and must not block saving the task. */
async function safely(label: string, step: () => Promise<unknown>): Promise<void> {
  try {
    await step();
  } catch (error) {
    console.warn(`Falha ao gerar o aviso (${label}):`, error);
  }
}

/**
 * Tells the managers that a task was finished, by the collaborator on the board or by the system
 * (RDO, inspection, APR, OM closed). What counts is the collaborator the task belongs to.
 */
export function notifyTaskCompleted(
  task: TaskRef,
  how: { by?: Actor | null; system?: boolean } = {},
  users: UserRepository = defaultUserRepository
): Promise<void> {
  return safely("tarefa concluída", async () => {
    const team = await loadTeam(users);
    const owner = team.find((u) => u.id === task.collaboratorId) ?? null;
    await notify(buildTaskCompletedNotices(task, owner, selectManagerIds(team), how));
  });
}

/** The new responsible is told about a task created for them or handed to them. */
export function notifyTaskAssigned(task: Pick<Task, "title" | "dueDate" | "collaboratorId">, by: Actor): Promise<void> {
  return safely("tarefa atribuída", async () => {
    if (task.collaboratorId) await notify(buildTaskAssignedNotice(task, by, task.collaboratorId));
  });
}

/** Deadline changed or task reopened: the responsible and the managers are told. */
export function notifyTaskChanged(
  task: Pick<Task, "title" | "collaboratorId">,
  changes: readonly TaskChange[],
  by: Actor,
  users: UserRepository = defaultUserRepository
): Promise<void> {
  return safely("tarefa alterada", async () => {
    if (!changes.length) return;
    const managers = selectManagerIds(await loadTeam(users));
    await notify(buildTaskChangeNotices(task, changes, by, task.collaboratorId, managers));
  });
}

export function notifyTaskDeleted(task: Pick<Task, "title" | "collaboratorId">, by: Actor): Promise<void> {
  return safely("tarefa excluída", () => notify(buildTaskDeletedNotice(task, by)));
}

/**
 * Called each time the bell is refreshed: the person's reminders of today whose time has come become notices
 * (once each). With the bell polling every minute, a reminder shows up within about a minute of its time.
 */
export function syncDueReminders(userId: number, now = new Date()): Promise<void> {
  return safely("lembretes", async () => {
    const today = todayInSaoPaulo(now);
    const clock = now.toLocaleTimeString("en-GB", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });
    const due = dueReminders(await reminderRepository.findMany(userId), today, clock);
    await notify(due.map((r) => buildReminderNotice(userId, r)));
  });
}

export interface ManagerAlertsResult {
  tarefasAtrasadas: number;
  tarefasParadas: number;
  colaboradoresSemTarefas: number;
  avisos: number;
}

/**
 * Daily job: late tasks, tasks stalled for a week and tasks due today or tomorrow (a summary to each person
 * involved, and one to the managers), and collaborators who have not added a task for a week. Summaries are
 * refreshed while unread, so they do not pile up day after day.
 */
export async function runManagerAlerts(
  today = todayInSaoPaulo(),
  tasksRepo: TaskRepository = defaultTaskRepository,
  users: UserRepository = defaultUserRepository
): Promise<ManagerAlertsResult> {
  const [tasks, team] = await Promise.all([tasksRepo.findMany(), loadTeam(users)]);
  const active = new Set(team.filter((u) => u.active).map((u) => u.id));
  const managers = selectManagerIds(team);
  const board = tasks.map((t) => ({ ...t, collaboratorId: t.collaboratorId !== null && active.has(t.collaboratorId) ? t.collaboratorId : null }));

  const late = lateTasksByCollaborator(board, today);
  const idle = findIdleCollaborators(team, tasks, today);
  const stalled = stalledTasks(board, STALLED_DAYS, today);
  const avisos = await notify([
    ...buildLateTaskNotices(late, managers, today),
    ...buildIdleCollaboratorNotices(idle, managers),
    ...buildStalledTaskNotices(stalled, managers),
    ...buildDueSoonNotices(board, today),
  ]);
  return {
    tarefasAtrasadas: late.reduce((n, g) => n + g.tasks.length, 0),
    tarefasParadas: stalled.length,
    colaboradoresSemTarefas: idle.length,
    avisos,
  };
}
