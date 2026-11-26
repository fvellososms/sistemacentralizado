import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { brDate, findPlannedTask, recordTask } from "./record-tasks.ts";
import { validateTask, type Task } from "./tasks.ts";

describe("tarefas geradas por registros", () => {
  const base = { company: "PETMAX", collaboratorId: 2, collaborator: "Ana", date: "2026-11-30", title: "OM-0001 — Guarda-corpo" };

  it("gera tarefas válidas nas três categorias, para continuarem editáveis", () => {
    for (const category of ["APR", "Inspeção / checklist", "Oportunidade de melhoria"] as const) {
      const t = recordTask({ ...base, category, stage: "done" });
      assert.equal(validateTask({ ...t, collaboratorId: 2 }).isValid, true);
      assert.equal(t.dueDate, "2026-11-30");
    }
  });

  it("limita o título e formata a data", () => {
    assert.ok(recordTask({ ...base, title: "x".repeat(500), category: "APR", stage: "todo" }).title.length <= 180);
    assert.equal(brDate("2026-11-30"), "30/11/2026");
  });
});

describe("tarefa planejada para o serviço feito", () => {
  const done = recordTask({ category: "APR", title: "APR 1", company: "PETMAX", stage: "done", date: "2026-11-26", collaboratorId: 2, collaborator: "Ana" });
  const planned = (over: Partial<Task>): Task => ({
    ...done,
    id: 1,
    title: "Fazer APR",
    stage: "todo",
    stageChangedAt: "2026-11-20T10:00:00.000Z",
    createdAt: "2026-11-20T10:00:00.000Z",
    ...over,
  });

  it("encontra a tarefa a fazer do mesmo colaborador, serviço, empresa e dia", () => {
    assert.equal(findPlannedTask([planned({ company: " petmax " })], done)?.id, 1);
  });

  it("não aproveita tarefa que difere em algum dado ou que não está a fazer", () => {
    const others = [
      planned({ collaboratorId: 3 }),
      planned({ category: "RDO" }),
      planned({ company: "LMSG" }),
      planned({ dueDate: "2026-11-27" }),
      planned({ stage: "doing" }),
      planned({ stage: "done" }),
    ];
    assert.equal(findPlannedTask(others, done), null);
  });

  it("escolhe só a mais antiga quando há mais de uma", () => {
    const list = [planned({ id: 5, createdAt: "2026-11-22T10:00:00.000Z" }), planned({ id: 9, createdAt: "2026-11-19T10:00:00.000Z" })];
    assert.equal(findPlannedTask(list, done)?.id, 9);
  });
});
