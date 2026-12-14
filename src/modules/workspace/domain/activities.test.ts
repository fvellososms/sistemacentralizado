import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  activitiesToCsv,
  distinctParticipantNames,
  distinctValues,
  filterActivities,
  groupQuantities,
  isIsoDate,
  normalizeActivity,
  participantIds,
  participantNames,
  participantsOf,
  statusLabel,
  summarizeActivities,
  todayInSaoPaulo,
  upcomingVisits,
  VISIT_COLLABORATORS_MAX,
  validateActivity,
  weeklyTrend,
  type ActivityInput,
  type ActivityRecord,
} from "./activities.ts";

const TODAY = "2026-11-05";

const manual: ActivityInput = {
  occurredOn: "2026-10-20",
  company: "  PETMAX ",
  collaboratorId: 3,
  collaborator: "Ana Costa",
  category: "Revisões",
  quantity: 2,
  status: "completed",
  notes: "  PGR revisado ",
};

const visita: ActivityInput = {
  occurredOn: "2026-11-04",
  company: "Hotel Marina",
  collaboratorId: 3,
  collaborator: "Ana Costa",
  visitType: "inspecao",
  objective: "Inspeção de andaimes da fachada",
  status: "realizada",
  projectId: 9901,
  projectName: "Hotel Marina",
  notes: "Andaimes liberados",
};

const eso: ActivityInput = {
  externalId: "eso-1",
  occurredOn: "2026-10-21",
  company: "Grupo CTV",
  collaborator: "Bruno Lima",
  category: "Eventos eSocial",
  eventCode: "S-2240",
  quantity: 10,
  submittedQuantity: 8,
  status: "pending",
};

const record = (over: Partial<ActivityRecord>): ActivityRecord => ({
  ...normalizeActivity(manual, "manual"),
  ...over,
});

describe("Workspace Activity Rules", () => {
  it("validates calendar dates strictly", () => {
    assert.equal(isIsoDate("2026-02-28"), true);
    assert.equal(isIsoDate("2026-02-30"), false);
    assert.equal(isIsoDate("28/02/2026"), false);
  });

  it("formats today in the São Paulo time zone", () => {
    assert.equal(todayInSaoPaulo(new Date("2026-11-05T01:30:00Z")), "2026-11-04");
  });

  it("accepts complete visits, manual activities and ESO records", () => {
    assert.deepEqual(validateActivity(visita, "visita", TODAY), { isValid: true, errors: {} });
    assert.deepEqual(validateActivity(manual, "manual"), { isValid: true, errors: {} });
    assert.deepEqual(validateActivity(eso, "eso"), { isValid: true, errors: {} });
  });

  it("requires a system user for visits and manual activities", () => {
    assert.ok(validateActivity({ ...manual, collaboratorId: undefined }, "manual").errors.collaboratorId);
    assert.ok(validateActivity({ ...visita, collaboratorId: 0 }, "visita").errors.collaboratorId);
    assert.ok(validateActivity({ ...eso, collaborator: " " }, "eso").errors.collaborator);
  });

  it("validates visit type, objective, status and date", () => {
    const { errors } = validateActivity({ ...visita, visitType: "outra" as never, objective: "x", status: "completed" as never }, "visita", TODAY);
    assert.ok(errors.visitType && errors.objective && errors.status);
    assert.match(validateActivity({ ...visita, occurredOn: "2026-11-10" }, "visita", TODAY).errors.status!, /futura/);
    assert.equal(validateActivity({ ...visita, occurredOn: "2026-11-10", status: "agendada" }, "visita", TODAY).isValid, true);
  });

  it("restricts manual categories and quantity range", () => {
    const { errors } = validateActivity({ ...manual, category: "Eventos eSocial", quantity: 0 }, "manual");
    assert.ok(errors.category);
    assert.ok(errors.quantity);
  });

  it("checks ESO event code, submitted total and external id", () => {
    const { errors } = validateActivity({ ...eso, eventCode: "S-1000", submittedQuantity: 11, externalId: " " }, "eso");
    assert.ok(errors.eventCode && errors.submittedQuantity && errors.externalId);
  });

  it("normalizes each source keeping only its fields", () => {
    const m = normalizeActivity({ ...manual, eventCode: "S-2240", externalId: "x", submittedQuantity: 5 }, "manual");
    assert.equal(m.company, "PETMAX");
    assert.equal(m.notes, "PGR revisado");
    assert.equal(m.eventCode, null);
    assert.equal(m.externalId, null);
    assert.equal(m.submittedQuantity, 0);
    assert.equal(m.visitType, null);

    const v = normalizeActivity({ ...visita, quantity: 9 }, "visita");
    assert.equal(v.quantity, 1);
    assert.equal(v.category, "Inspeção de segurança");
    assert.equal(v.projectId, 9901);
    assert.equal(v.collaboratorId, 3);
  });

  it("filters by period, company, collaborator, source and search text", () => {
    const rows = [
      record({ occurredOn: "2026-10-01", company: "A", collaborator: "Ana" }),
      record({ occurredOn: "2026-10-10", company: "B", collaborator: "Bruno", source: "eso", notes: "Laudo" }),
      record({ occurredOn: "2026-10-20", company: "A", collaborator: "Bruno", source: "visita", objective: "Andaimes" }),
    ];
    assert.equal(filterActivities(rows, { from: "2026-10-05", to: "2026-10-15" }).length, 1);
    assert.equal(filterActivities(rows, { company: "A", collaborator: "Bruno" }).length, 1);
    assert.equal(filterActivities(rows, { source: "eso" }).length, 1);
    assert.equal(filterActivities(rows, { search: "andaimes" }).length, 1);
  });

  it("summarizes visits carried out and scheduled, ESO events and manual units", () => {
    const rows = [
      record({ source: "visita", quantity: 1, status: "realizada" }),
      record({ source: "visita", quantity: 1, status: "agendada" }),
      record({ source: "visita", quantity: 1, status: "cancelada" }),
      record({ source: "eso", quantity: 10, submittedQuantity: 8 }),
      record({ source: "eso", quantity: 10, submittedQuantity: 5 }),
      record({ source: "manual", quantity: 3 }),
    ];
    assert.deepEqual(summarizeActivities(rows), { visits: 1, scheduledVisits: 1, informed: 20, submitted: 13, manual: 3, sendRate: 65 });
    assert.equal(summarizeActivities([]).sendRate, null);
  });

  it("groups quantities ignoring visits not carried out", () => {
    const rows = [
      record({ company: "B", quantity: 1 }),
      record({ company: "A", quantity: 2 }),
      record({ company: "B", quantity: 4 }),
      record({ company: "C", source: "visita", status: "agendada", quantity: 1 }),
    ];
    assert.deepEqual(groupQuantities(rows, "company"), [
      { name: "B", quantity: 5 },
      { name: "A", quantity: 2 },
    ]);
    assert.deepEqual(distinctValues(rows, "company"), ["A", "B", "C"]);
  });

  it("groups the trend by ISO week, counting only visits carried out", () => {
    const rows = [
      record({ occurredOn: "2026-10-19", quantity: 1 }),
      record({ occurredOn: "2026-10-25", quantity: 2 }),
      record({ occurredOn: "2026-10-26", quantity: 4, source: "eso" }),
      record({ occurredOn: "2026-10-26", quantity: 1, source: "visita", status: "realizada" }),
      record({ occurredOn: "2026-10-27", quantity: 1, source: "visita", status: "agendada" }),
    ];
    assert.deepEqual(weeklyTrend(rows), [
      { weekStart: "2026-10-19", visita: 0, eso: 0, manual: 3 },
      { weekStart: "2026-10-26", visita: 1, eso: 4, manual: 0 },
    ]);
  });

  it("lists upcoming scheduled visits, soonest first", () => {
    const rows = [
      record({ source: "visita", status: "agendada", occurredOn: "2026-11-09", collaborator: "Bruno" }),
      record({ source: "visita", status: "agendada", occurredOn: "2026-11-06", collaborator: "Ana" }),
      record({ source: "visita", status: "agendada", occurredOn: "2026-11-01" }),
      record({ source: "visita", status: "realizada", occurredOn: "2026-11-07" }),
    ];
    assert.deepEqual(upcomingVisits(rows, TODAY).map((r) => r.occurredOn), ["2026-11-06", "2026-11-09"]);
  });

  it("exports CSV with labels, quotes and formula escaping", () => {
    const csv = activitiesToCsv([record({ company: '=HYPERLINK("x")', notes: null })]);
    assert.ok(csv.startsWith("﻿\"Data\";"));
    const line = csv.split("\r\n")[1];
    assert.ok(line.includes(`"'=HYPERLINK(""x"")"`));
    assert.ok(line.includes('"Concluído"'));
    assert.ok(line.includes('"Manual"'));
    assert.equal(statusLabel("agendada"), "Agendada");
  });
});

describe("Visits with several collaborators", () => {
  const pessoas = [{ id: 3, name: "Ana Costa" }, { id: 4, name: "Bruno Lima" }, { id: 5, name: "Carla Dias" }];
  const duasPessoas = { ...record({ source: "visita", category: "Inspeção de segurança", status: "realizada" }), participants: pessoas.slice(0, 2) };

  it("takes the people from collaboratorIds, or from the single collaboratorId, without repeats", () => {
    assert.deepEqual(participantIds({ collaboratorIds: [3, 4, 3, 5] }), [3, 4, 5]);
    assert.deepEqual(participantIds({ collaboratorId: 3 }), [3]);
    assert.deepEqual(participantIds({ collaboratorId: 3, collaboratorIds: [4] }), [4]);
    assert.deepEqual(participantIds({}), []);
  });

  it("requires at least one valid collaborator and limits how many", () => {
    const base = { ...visita, collaboratorId: undefined };
    assert.equal(validateActivity({ ...base, collaboratorIds: [3, 4, 5] }, "visita", TODAY).isValid, true);
    assert.equal(validateActivity({ ...visita }, "visita", TODAY).isValid, true); // old requests with one id keep working
    assert.equal(validateActivity({ ...base, collaboratorIds: [] }, "visita", TODAY).errors.collaboratorId, "Selecione ao menos um colaborador.");
    assert.equal(validateActivity({ ...base, collaboratorIds: [3, -1] }, "visita", TODAY).errors.collaboratorId, "Colaborador inválido.");
    assert.equal(validateActivity({ ...base, collaboratorIds: [3, "x" as never] }, "visita", TODAY).errors.collaboratorId, "Colaborador inválido.");
    const demais = Array.from({ length: VISIT_COLLABORATORS_MAX + 1 }, (_, i) => i + 1);
    assert.match(validateActivity({ ...base, collaboratorIds: demais }, "visita", TODAY).errors.collaboratorId ?? "", /até 15/);
  });

  it("manual activities keep a single collaborator", () => {
    assert.equal(validateActivity({ ...manual, collaboratorIds: [3, 4] }, "manual").errors.collaboratorId, "Este tipo de registro tem um só colaborador.");
    assert.equal(validateActivity({ ...manual, collaboratorIds: [3] }, "manual").isValid, true);
  });

  it("a record without participants has just its own collaborator", () => {
    assert.deepEqual(participantsOf(record({})), [{ id: 3, name: "Ana Costa" }]);
    assert.equal(participantNames(record({})), "Ana Costa");
    assert.equal(participantNames(duasPessoas), "Ana Costa, Bruno Lima");
  });

  it("the collaborator filter and the search find any participant", () => {
    const outra = { ...record({ collaborator: "Diego Reis", collaboratorId: 6, source: "visita" }) };
    const rows = [duasPessoas, outra];
    assert.equal(filterActivities(rows, { collaborator: "Bruno Lima" }).length, 1); // not the main one, still found
    assert.equal(filterActivities(rows, { collaborator: "Ana Costa" }).length, 1);
    assert.equal(filterActivities(rows, { collaborator: "Diego Reis" }).length, 1);
    assert.equal(filterActivities(rows, { search: "bruno" }).length, 1);
  });

  it("lists every distinct person for the filter", () => {
    assert.deepEqual(distinctParticipantNames([duasPessoas, record({ collaborator: "Ana Costa" }), record({ collaborator: "Zeca", collaboratorId: 9 })]), ["Ana Costa", "Bruno Lima", "Zeca"]);
  });

  it("exports all the names in the collaborator column", () => {
    assert.ok(activitiesToCsv([duasPessoas]).includes('"Ana Costa; Bruno Lima"'));
  });

  it("normalizing keeps the first person as the main collaborator", () => {
    const registro = normalizeActivity({ ...visita, collaboratorIds: [4, 3], collaboratorId: 4, collaborator: "Bruno Lima" }, "visita");
    assert.deepEqual([registro.collaboratorId, registro.collaborator], [4, "Bruno Lima"]);
    assert.equal("participants" in registro, false);
  });
});

