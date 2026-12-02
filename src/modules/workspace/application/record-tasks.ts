/**
 * Keeps the task board in step with RDOs, inspections, APRs and improvement opportunities.
 * None of these functions throw: the board is secondary and must not undo or block the record.
 */

import { getProjects } from "@/modules/projects/application/get-projects";
import { normalizeEmail } from "@/modules/users/domain/rules";
import { defaultUserRepository } from "@/modules/users/infrastructure/user-repository";
import { todayInSaoPaulo } from "../domain/activities";
import { brDate, findPlannedTask, recordTask } from "../domain/record-tasks";
import { nextRecurringTask, rdoTaskRecord, type Task, type TaskRecord } from "../domain/tasks";
import { defaultTaskRepository } from "../infrastructure/task-repository";
import { notifyTaskCompleted } from "./manager-alerts";

type Collaborator = { id: number; name: string };

async function safely(origin: string, action: () => Promise<unknown>): Promise<void> {
  try {
    await action();
  } catch (error) {
    console.warn(`Falha ao atualizar a tarefa de ${origin} no quadro:`, error);
  }
}

async function findProject(match: { id?: number | null; code?: string | null }) {
  const projects = await getProjects();
  return projects.find((p) => (match.id ? p.id === match.id : !!match.code && p.code === match.code)) ?? null;
}

const companyOf = (project: Awaited<ReturnType<typeof findProject>>, fallback: string) =>
  project?.clientCompanyName || project?.companyName || fallback;

/**
 * Work done on the site's own screens: completes the task already planned for it ("a fazer"),
 * or adds a finished one. One per origin, so saving or sending the record again changes nothing.
 */
async function completeOrCreate(origin: string, done: TaskRecord) {
  if (await defaultTaskRepository.findByOrigin(origin)) return;
  const planned = findPlannedTask(await defaultTaskRepository.findMany(), done);
  if (!planned) {
    await notifyTaskCompleted(await defaultTaskRepository.create(done, origin), { system: true });
    return;
  }
  // Same rule as completing it by hand: a recurring task schedules its next occurrence.
  const next = nextRecurringTask(planned, todayInSaoPaulo());
  if (next) await defaultTaskRepository.create(next);
  const finished = await defaultTaskRepository.update(planned.id, { ...toRecord(planned), stage: "done", recurrence: null }, true, origin);
  if (finished) await notifyTaskCompleted(finished, { system: true });
}

export function registerRdoTask(
  rdo: { id: number; projectId: number; rdoNumber: number; date: string },
  author: Collaborator
) {
  const origin = `rdo:${rdo.id}`;
  return safely(origin, async () => {
    const project = await findProject({ id: rdo.projectId });
    if (!project) return;
    await completeOrCreate(
      origin,
      rdoTaskRecord({
        rdoNumber: rdo.rdoNumber,
        date: rdo.date,
        generatedOn: todayInSaoPaulo(),
        projectName: project.name,
        company: companyOf(project, project.name),
        collaboratorId: author.id,
        collaborator: author.name,
      })
    );
  });
}

export function registerInspectionTask(
  inspection: { id: number; projectId: number; modeloNome: string; dataInspecao: string },
  author: Collaborator
) {
  const origin = `insp:${inspection.id}`;
  return safely(origin, async () => {
    const project = await findProject({ id: inspection.projectId });
    const obra = project?.name ?? "Obra";
    await completeOrCreate(origin, recordTask({
      category: "Inspeção / checklist",
      title: `Inspeção: ${inspection.modeloNome} — ${obra} (${brDate(inspection.dataInspecao)})`,
      company: companyOf(project, obra),
      stage: "done",
      date: todayInSaoPaulo(),
      collaboratorId: author.id,
      collaborator: author.name,
    }));
  });
}

/** Called when the APR is sent for approval: that is when its author finished filling it. */
export function registerAprTask(
  apr: { id: number; codigo: string | null; obraCodigo: string | null; obraNome: string | null },
  author: Collaborator
) {
  const origin = `apr:${apr.id}`;
  return safely(origin, async () => {
    const project = await findProject({ code: apr.obraCodigo });
    const obra = project?.name ?? apr.obraNome ?? "Obra";
    await completeOrCreate(origin, recordTask({
      category: "APR",
      title: `APR ${apr.codigo ?? apr.id} — ${obra}`,
      company: companyOf(project, obra),
      stage: "done",
      date: todayInSaoPaulo(),
      collaboratorId: author.id,
      collaborator: author.name,
    }));
  });
}

/** Open task for the person responsible, only when the e-mail belongs to an active user of the system. */
export function registerNcTask(nc: {
  id: number;
  numero: string;
  titulo: string;
  projectId: number;
  projectName: string | null;
  responsavelEmail: string;
  prazo: string;
}) {
  const origin = `nc:${nc.id}`;
  return safely(origin, async () => {
    const user = await defaultUserRepository.findByEmail(normalizeEmail(nc.responsavelEmail));
    if (!user || !user.active) return;
    const project = await findProject({ id: nc.projectId });
    if (await defaultTaskRepository.findByOrigin(origin)) return;
    await defaultTaskRepository.create(recordTask({
      category: "Oportunidade de melhoria",
      title: `${nc.numero} — ${nc.titulo}`,
      company: companyOf(project, nc.projectName ?? "Obra"),
      stage: "todo",
      date: nc.prazo,
      collaboratorId: user.id,
      collaborator: user.name,
    }), origin);
  });
}

const toRecord = (task: Task): TaskRecord => ({
  title: task.title,
  company: task.company,
  collaboratorId: task.collaboratorId,
  collaborator: task.collaborator,
  category: task.category,
  stage: task.stage,
  dueDate: task.dueDate,
  notes: task.notes,
  recurrence: task.recurrence,
});

export function completeRecordTask(origin: string) {
  return safely(origin, async () => {
    const task = await defaultTaskRepository.findByOrigin(origin);
    if (task && task.stage !== "done") {
      const finished = await defaultTaskRepository.update(task.id, { ...toRecord(task), stage: "done" }, true);
      if (finished) await notifyTaskCompleted(finished, { system: true });
    }
  });
}

export function rescheduleRecordTask(origin: string, dueDate: string) {
  return safely(origin, async () => {
    const task = await defaultTaskRepository.findByOrigin(origin);
    if (task) await defaultTaskRepository.update(task.id, { ...toRecord(task), dueDate }, false);
  });
}

export function removeRecordTask(origin: string) {
  return safely(origin, async () => {
    const task = await defaultTaskRepository.findByOrigin(origin);
    if (task) await defaultTaskRepository.delete(task.id);
  });
}
