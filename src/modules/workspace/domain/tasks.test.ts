import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  daysBetween,
  deadlineState,
  kanbanLanes,
  laneTotal,
  stageCards,
  describeRecurrence,
  isArchived,
  statsPeriodOf,
  statsPeriods,
  tasksInPeriod,
  isDelegation,
  nextOccurrence,
  nextRecurringTask,
  normalizeTask,
  stalledTasks,
  summarizeTaskBoard,
  rdoTaskRecord,
  taskToActivity,
  taskStats,
  validateTask,
  type Task,
} from "./tasks.ts";

const TODAY = "2026-11-04";

const task = (over: Partial<Task>): Task => ({
  id: 1,
  title: "Revisar PGR",
  company: "Atlas",
  collaboratorId: 1,
  collaborator: "Ana",
  category: "Revisões",
  stage: "todo",
  dueDate: null,
  notes: null,
  recurrence: null,
  stageChangedAt: "2026-11-01T10:00:00.000Z",
  createdAt: "2026-10-01T10:00:00.000Z",
  ...over,
});

describe("Workspace Task Rules", () => {
  it("accepts a valid task and applies the default category", () => {
    const input = { title: " Revisar PGR ", company: "Atlas", collaboratorId: 4, stage: "todo" as const };
    assert.equal(validateTask(input).isValid, true);
    assert.deepEqual(normalizeTask(input, " Ana "), {
      title: "Revisar PGR",
      company: "Atlas",
      collaboratorId: 4,
      collaborator: "Ana",
      category: "Outras atividades",
      stage: "todo",
      dueDate: null,
      notes: null,
      recurrence: null,
    });
  });

  it("accepts the categories split out of 'Outras atividades'", () => {
    for (const category of ["Relatórios", "Sistemas e tecnologia", "Processos e fluxogramas", "Saúde ocupacional", "Comunicação", "Comercial e Financeiro"]) {
      assert.equal(validateTask({ title: "Tarefa", company: "Atlas", collaboratorId: 4, stage: "todo", category }).errors.category, undefined, category);
    }
  });

  it("rejects missing texts, unknown stage, category and invalid deadline", () => {
    const { errors } = validateTask({ title: "", stage: "blocked" as never, category: "Outra", dueDate: "2026-13-01" });
    for (const field of ["title", "company", "collaboratorId", "stage", "category", "dueDate"]) {
      assert.ok(field in errors, `missing error for ${field}`);
    }
  });

  it("classifies past deadlines as late or met", () => {
    assert.equal(deadlineState(task({ dueDate: "2026-11-03" }), TODAY), "late");
    assert.equal(deadlineState(task({ dueDate: "2026-11-03", stage: "done" }), TODAY), "met");
    assert.equal(deadlineState(task({ dueDate: TODAY }), TODAY), null);
    assert.equal(deadlineState(task({ dueDate: null }), TODAY), null);
  });

  it("computes stats per group with late count and completion", () => {
    const stats = taskStats(
      [
        task({ collaborator: "Ana", stage: "done" }),
        task({ collaborator: "Ana", stage: "doing", dueDate: "2026-11-01" }),
        task({ collaborator: "Bruno", stage: "todo" }),
      ],
      "collaborator",
      TODAY
    );
    assert.deepEqual(stats[0], { name: "Ana", todo: 0, doing: 1, done: 1, late: 1, total: 2, donePercent: 50 });
    assert.equal(stats[1].name, "Bruno");
  });

  it("lists open tasks idle for at least the given days", () => {
    const stalled = stalledTasks(
      [
        task({ id: 1, stageChangedAt: "2026-10-20T09:00:00.000Z" }),
        task({ id: 2, stageChangedAt: "2026-11-03T09:00:00.000Z" }),
        task({ id: 3, stage: "done", stageChangedAt: "2026-09-01T09:00:00.000Z" }),
      ],
      7,
      TODAY
    );
    assert.deepEqual(stalled.map((t) => [t.id, t.idleDays]), [[1, 15]]);
    assert.equal(daysBetween("2026-10-30", TODAY), 5);
  });

  it("builds one kanban lane per collaborator, filtered by company", () => {
    const tasks = [
      task({ id: 1, collaborator: "Bruno", stage: "doing" }),
      task({ id: 2, collaborator: "Ana", stage: "todo" }),
      task({ id: 3, collaborator: "Ana", stage: "done", company: "Aurora" }),
    ];
    const lanes = kanbanLanes(tasks);
    assert.deepEqual(lanes.map((l) => l.collaborator), ["Ana", "Bruno"]);
    assert.equal(lanes[0].stages.done.length, 1);
    assert.deepEqual(kanbanLanes(tasks, "Aurora").map((l) => l.collaborator), ["Ana"]);
  });

  it("summarizes the board for the menu badge and the overview", () => {
    const summary = summarizeTaskBoard(
      [
        task({ id: 1, stage: "todo", dueDate: "2026-11-01", stageChangedAt: "2026-10-01T10:00:00.000Z" }),
        task({ id: 2, stage: "doing", dueDate: "2026-11-10", stageChangedAt: "2026-11-03T10:00:00.000Z" }),
        task({ id: 3, stage: "done", dueDate: "2026-10-01" }),
      ],
      TODAY
    );
    assert.deepEqual(summary, { total: 3, open: 2, late: 1, stalled: 1, done: 1 });
    assert.equal(summarizeTaskBoard([], TODAY).late, 0);
  });
});

describe("recorrência de tarefas", () => {
  const weekly = { frequency: "weekly", interval: 2 } as const;
  const monthly = { frequency: "monthly", interval: 1, monthDay: 31 } as const;

  it("calcula a próxima data semanal e quinzenal", () => {
    assert.equal(nextOccurrence({ frequency: "weekly", interval: 1 }, "2026-11-04", "2026-11-04"), "2026-11-11");
    assert.equal(nextOccurrence(weekly, "2026-11-04", "2026-11-04"), "2026-11-18");
  });

  it("calcula a próxima data mensal no dia escolhido, limitada ao fim do mês", () => {
    assert.equal(nextOccurrence({ frequency: "monthly", interval: 1, monthDay: 15 }, "2026-11-15", "2026-11-15"), "2026-12-15");
    assert.equal(nextOccurrence(monthly, "2026-01-31", "2026-01-31"), "2026-02-28");
    assert.equal(nextOccurrence({ frequency: "monthly", interval: 2, monthDay: 10 }, "2026-12-10", "2026-12-10"), "2027-02-10");
  });

  it("pula ocorrências que já passaram", () => {
    assert.equal(nextOccurrence({ frequency: "weekly", interval: 1 }, "2026-10-01", "2026-11-04"), "2026-11-05");
  });

  it("valida a regra de repetição", () => {
    const base = { title: "a", company: "b", collaboratorId: 1, stage: "todo" as const };
    assert.equal(validateTask({ ...base, dueDate: "2026-11-04", recurrence: weekly }).isValid, true);
    assert.ok(validateTask({ ...base, recurrence: weekly }).errors.recurrence);
    assert.ok(validateTask({ ...base, dueDate: "2026-11-04", recurrence: { frequency: "weekly", interval: 0 } }).errors.recurrence);
    assert.ok(validateTask({ ...base, dueDate: "2026-11-04", recurrence: { frequency: "monthly", interval: 1 } }).errors.recurrence);
  });

  it("gera a próxima tarefa em A fazer e ignora tarefas sem repetição", () => {
    const next = nextRecurringTask(task({ stage: "done", dueDate: "2026-11-04", recurrence: weekly }), "2026-11-04");
    assert.equal(next?.stage, "todo");
    assert.equal(next?.dueDate, "2026-11-18");
    assert.equal(nextRecurringTask(task({ dueDate: "2026-11-04" }), "2026-11-04"), null);
  });

  it("descreve a regra", () => {
    assert.equal(describeRecurrence(weekly), "A cada 2 semanas");
    assert.equal(describeRecurrence({ frequency: "monthly", interval: 1, monthDay: 15 }), "Todo mês, dia 15");
  });
});

describe("delegação de tarefas", () => {
  it("é delegação quando o responsável é outra pessoa que não o autor", () => {
    assert.equal(isDelegation(1, undefined, 2), true); // criada para um terceiro
    assert.equal(isDelegation(1, undefined, 1), false); // criada para si mesmo
    assert.equal(isDelegation(1, 3, 2), true); // reatribuída a um terceiro
    assert.equal(isDelegation(1, 2, 2), false); // responsável não mudou
    assert.equal(isDelegation(1, 3, 1), false); // assumiu para si
  });
});

describe("tarefas como atividades manuais", () => {
  it("espelha a tarefa como atividade manual com situação conforme etapa e prazo", () => {
    const open = taskToActivity(task({ id: 7, dueDate: "2026-11-01" }), TODAY);
    assert.equal(open.source, "manual");
    assert.equal(open.id, -7);
    assert.equal(open.taskId, 7);
    assert.equal(open.taskTitle, "Revisar PGR");
    assert.equal(open.status, "overdue");
    assert.equal(open.occurredOn, "2026-11-01");
    assert.equal(taskToActivity(task({ dueDate: "2026-12-01" }), TODAY).status, "pending");
    assert.equal(taskToActivity(task({ dueDate: "2026-11-01", stage: "done" }), TODAY).status, "completed");
  });

  it("usa a data de criação quando não há prazo", () => {
    assert.equal(taskToActivity(task({ dueDate: null }), TODAY).occurredOn, "2026-10-01");
  });
});

describe("tarefa gerada por RDO", () => {
  const base = { rdoNumber: 12, date: "2026-11-04", projectName: "Fábrica PETMAX", company: "PETMAX", collaboratorId: 3, collaborator: "Ana", generatedOn: "2026-11-06" };

  it("cria tarefa já concluída na categoria RDO", () => {
    const r = rdoTaskRecord(base);
    assert.equal(r.title, "RDO nº 12 — Fábrica PETMAX (04/11/2026)");
    assert.equal(r.stage, "done");
    assert.equal(r.category, "RDO");
    assert.equal(r.dueDate, "2026-11-06"); // dia em que a tarefa foi gerada, não o dia do RDO
    assert.equal(r.collaboratorId, 3);
    assert.equal(validateTask({ ...r, collaboratorId: r.collaboratorId ?? undefined }).isValid, true);
  });

  it("limita o título ao tamanho máximo", () => {
    assert.ok(rdoTaskRecord({ ...base, projectName: "x".repeat(400) }).title.length <= 180);
  });
});

describe("arquivamento de tarefas", () => {
  const done = (over: Partial<Task>) => task({ stage: "done", dueDate: "2026-11-01", stageChangedAt: "2026-10-30T15:00:00.000Z", ...over });

  it("arquiva tarefa feita 3 dias após o prazo", () => {
    assert.equal(isArchived(done({}), "2026-11-03"), false);
    assert.equal(isArchived(done({}), "2026-11-04"), true);
  });

  it("não arquiva tarefa aberta ou sem prazo", () => {
    assert.equal(isArchived(done({ stage: "doing" }), "2026-12-01"), false);
    assert.equal(isArchived(done({ dueDate: null }), "2026-12-01"), false);
  });

  it("conta da conclusão quando a tarefa foi concluída com atraso", () => {
    const late = done({ stageChangedAt: "2026-11-20T15:00:00.000Z" });
    assert.equal(isArchived(late, "2026-11-20"), false);
    assert.equal(isArchived(late, "2026-11-23"), true);
  });
});

describe("períodos de 30 dias das estatísticas", () => {
  const done = (id: number, finished: string) => task({ id, stage: "done", stageChangedAt: `${finished}T15:00:00.000Z` });

  it("conta janelas de 30 dias a partir de 05/11/2026, para frente e para trás", () => {
    assert.deepEqual(statsPeriodOf("2026-11-05"), { start: "2026-11-05", end: "2026-12-04" });
    assert.deepEqual(statsPeriodOf("2026-12-04"), { start: "2026-11-05", end: "2026-12-04" });
    assert.deepEqual(statsPeriodOf("2026-12-05"), { start: "2026-12-05", end: "2027-01-03" });
    assert.deepEqual(statsPeriodOf("2026-11-04"), { start: "2026-10-06", end: "2026-11-04" });
  });

  it("lista do período atual até o da tarefa concluída mais antiga", () => {
    const starts = statsPeriods([done(1, "2026-10-20")], "2026-12-10").map((p) => p.start);
    assert.deepEqual(starts, ["2026-12-05", "2026-11-05", "2026-10-06"]);
  });

  it("inclui concluídas pelo dia da conclusão e abertas só no período atual", () => {
    const tasks = [done(1, "2026-11-10"), done(2, "2026-12-10"), task({ id: 3 })];
    const today = "2026-12-12";
    assert.deepEqual(tasksInPeriod(tasks, statsPeriodOf("2026-11-10"), today).map((t) => t.id), [1]);
    assert.deepEqual(tasksInPeriod(tasks, statsPeriodOf(today), today).map((t) => t.id), [2, 3]);
  });
});

describe("Task board on the phone", () => {
  const tasks = [
    task({ id: 1, title: "Sem prazo", collaborator: "Ana", stage: "todo", dueDate: null }),
    task({ id: 2, title: "Depois", collaborator: "Ana", stage: "todo", dueDate: "2026-11-20" }),
    task({ id: 3, title: "Atrasada", collaborator: "Bia", stage: "todo", dueDate: "2026-11-01" }),
    task({ id: 4, title: "Fazendo", collaborator: "Ana", stage: "doing", dueDate: "2026-11-10" }),
  ];
  const lanes = kanbanLanes(tasks);

  it("lists a stage with the nearest deadline first and no deadline last", () => {
    assert.deepEqual(stageCards(lanes, "todo").map((t) => t.title), ["Atrasada", "Depois", "Sem prazo"]);
  });

  it("restricts the list to one collaborator", () => {
    assert.deepEqual(stageCards(lanes, "todo", "Ana").map((t) => t.title), ["Depois", "Sem prazo"]);
    assert.deepEqual(stageCards(lanes, "done"), []);
  });

  it("counts the tasks of a lane", () => {
    assert.deepEqual(lanes.map((l) => [l.collaborator, laneTotal(l)]), [["Ana", 3], ["Bia", 1]]);
  });
});
