import { AppError } from "@/shared/errors/AppError";
import { resolveTeamMember } from "@/modules/users/application/team";
import { recordAudit } from "@/modules/audit/server";
import { isDelegation, nextRecurringTask, normalizeTask, validateTask, type TaskInput } from "../domain/tasks";
import { todayInSaoPaulo } from "../domain/activities";
import { defaultTaskRepository, type TaskRepository } from "../infrastructure/task-repository";

export async function listTasks(repo: TaskRepository = defaultTaskRepository) {
  return repo.findMany();
}

/** Validates the task and takes the collaborator name from the selected (active) user. */
async function prepare(input: Partial<TaskInput>) {
  const { isValid, errors } = validateTask(input);
  if (!isValid) throw new AppError(Object.values(errors).join(" "), 422, "TAREFA_INVALIDA");
  const member = await resolveTeamMember(input.collaboratorId);
  return normalizeTask(input as TaskInput, member.name);
}

export interface TaskActor {
  id: number;
  name: string;
}

export async function createTask(input: Partial<TaskInput>, repo: TaskRepository = defaultTaskRepository, actor?: TaskActor | null) {
  const created = await repo.create(await prepare(input));
  if (actor && created.collaboratorId && isDelegation(actor.id, undefined, created.collaboratorId)) {
    await recordAudit({
      actorId: actor.id,
      actorName: actor.name,
      action: "task_delegated",
      entity: "task",
      entityId: created.id,
      details: `“${created.title}” (${created.company}) · ${actor.name} → ${created.collaborator}`,
    });
  }
  return created;
}

export async function updateTask(id: number, input: Partial<TaskInput>, repo: TaskRepository = defaultTaskRepository, actor?: TaskActor | null) {
  const existing = await repo.findById(id);
  if (!existing) throw AppError.notFound("Tarefa não encontrada.");
  const data = await prepare(input);
  // Finishing a recurring task schedules the next occurrence; the finished one stops repeating
  // so completing it again (or editing it) cannot create duplicates.
  if (data.recurrence && existing.stage !== "done" && data.stage === "done") {
    const next = nextRecurringTask({ ...existing, ...data }, todayInSaoPaulo());
    if (next) {
      await repo.create(next);
      data.recurrence = null;
    }
  }
  const updated = await repo.update(id, data, data.stage !== existing.stage);
  if (!updated) throw AppError.internal("Não foi possível atualizar a tarefa.");
  if (actor && updated.collaboratorId && isDelegation(actor.id, existing.collaboratorId, updated.collaboratorId)) {
    await recordAudit({
      actorId: actor.id,
      actorName: actor.name,
      action: "task_delegated",
      entity: "task",
      entityId: id,
      details: `“${updated.title}” (${updated.company}) · ${existing.collaborator} → ${updated.collaborator}, por ${actor.name}`,
    });
  }
  return updated;
}

export async function deleteTask(id: number, repo: TaskRepository = defaultTaskRepository) {
  const existing = await repo.findById(id);
  if (!(await repo.delete(id))) throw AppError.notFound("Tarefa não encontrada.");
  return existing;
}
