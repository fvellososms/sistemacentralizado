import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { brtMoment, buildWeeklyReport, compareWithPreviousMonth, lateTasks, weekNumbers, weekWindow, type ReportData } from "./report.ts";

// Friday 2026-12-11, 08:00 in São Paulo
const FRIDAY = brtMoment("2026-12-11", "08:00:00");
const task = (over: Partial<ReportData["tasks"][number]>) => ({
  title: "Tarefa", collaborator: "Ana Souza", stage: "todo", dueDate: null, createdAt: "2026-11-01T12:00:00Z", doneAt: null, ...over,
});

describe("Weekly report: window", () => {
  it("goes from Monday to the moment of the report", () => {
    const w = weekWindow(FRIDAY);
    assert.equal(w.startDate, "2026-12-07");
    assert.equal(w.endDate, "2026-12-11");
    assert.equal(weekWindow(brtMoment("2026-12-13", "10:00:00")).startDate, "2026-12-07"); // Sunday belongs to the week before
  });
});

describe("Weekly report: tasks", () => {
  const data: ReportData = {
    oms: [],
    eso: [],
    tasks: [
      task({ title: "feita no prazo", stage: "done", dueDate: "2026-12-10", doneAt: "2026-12-09T15:00:00Z" }),
      task({ title: "feita atrasada", stage: "done", dueDate: "2026-12-04", doneAt: "2026-12-08T15:00:00Z" }),
      task({ title: "feita depois do relatório", stage: "done", dueDate: "2026-12-09", doneAt: "2026-12-12T15:00:00Z" }),
      task({ title: "aberta e vencida", dueDate: "2026-12-05" }),
      task({ title: "vence hoje", dueDate: "2026-12-11" }),
      task({ title: "sem prazo" }),
      task({ title: "criada depois", dueDate: "2026-12-01", createdAt: "2026-12-12T12:00:00Z" }),
    ],
  };

  it("counts what was finished in the week and what was late at that moment", () => {
    const n = weekNumbers(data, FRIDAY);
    assert.equal(n.completed, 2);
    assert.equal(n.completedLate, 1);
    assert.equal(n.onTimeRate, 50);
    // "feita depois do relatório" was still open on Friday morning and its deadline had passed
    assert.deepEqual(lateTasks(data.tasks, FRIDAY).map((t) => t.title), ["feita depois do relatório", "aberta e vencida"]);
    assert.equal(n.lateTasks, 2);
  });

  it("has no on-time rate when nothing was finished", () => {
    assert.equal(weekNumbers({ tasks: [], oms: [], eso: [] }, FRIDAY).onTimeRate, null);
  });
});

describe("Weekly report: OMs, people and comparison", () => {
  const data: ReportData = {
    tasks: [
      task({ title: "T1", collaborator: "Ana Souza", dueDate: "2026-12-01" }),
      task({ title: "T2", collaborator: "ana  souza", dueDate: "2026-12-09" }),
      task({ title: "T3", collaborator: "Carlos Lima", stage: "done", dueDate: "2026-12-10", doneAt: "2026-12-10T15:00:00Z" }),
    ],
    oms: [
      { title: "OM aberta vencida", responsible: "Carlos Lima", status: "aberta", prazo: "2026-12-08", createdAt: "2026-11-20T12:00:00Z", closedAt: null },
      { title: "OM registrada na semana", responsible: "Ana Souza", status: "aberta", prazo: "2026-12-30", createdAt: "2026-12-09T12:00:00Z", closedAt: null },
      { title: "OM encerrada na semana", responsible: "Ana Souza", status: "encerrada", prazo: "2026-12-09", createdAt: "2026-11-20T12:00:00Z", closedAt: "2026-12-10T12:00:00Z" },
      { title: "OM cancelada", responsible: "Ana Souza", status: "cancelada", prazo: "2026-12-01", createdAt: "2026-11-20T12:00:00Z", closedAt: null },
    ],
    eso: [{ collaborator: "Vera Dias", title: "S-2220", status: "overdue", occurredOn: "2026-12-03" }],
  };

  it("groups people ignoring case and spaces, the most delayed first", () => {
    const report = buildWeeklyReport(data, FRIDAY);
    assert.deepEqual(report.people.map((p) => [p.name, p.lateTasks.length, p.lateOms.length, p.lateEso.length, p.completed]), [
      ["Ana Souza", 2, 0, 0, 0],
      ["Vera Dias", 0, 0, 1, 0],
      ["Carlos Lima", 0, 1, 0, 1],
    ]);
    assert.equal(report.people[0].lateTasks[0].days, 10); // T1: due 01/12, report on 11/12
    assert.equal(report.numbers.omsRegistered, 1);
    assert.equal(report.numbers.omsClosed, 1);
    assert.equal(report.numbers.omsOpen, 2);
    assert.equal(report.numbers.omsLate, 1);
    assert.equal(report.lateEso, 1);
  });

  it("compares the week with the average of the four weeks before", () => {
    const rows = compareWithPreviousMonth(data, FRIDAY);
    assert.equal(rows.length, 5);
    assert.equal(rows[0].current, 1);
    assert.ok(rows.every((r) => Number.isFinite(r.average)));
    // four weeks back the older OM did not exist yet as late: averages come from each Friday, not from today
    assert.equal(compareWithPreviousMonth({ tasks: [], oms: [], eso: [] }, FRIDAY)[0].average, 0);
  });
});
