import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { auditLogsToCsv, distinctActors, filterAuditLogs, isOffHours, securitySummary, type AuditLogView } from "./insights.ts";

let n = 0;
const log = (over: Partial<AuditLogView>): AuditLogView => ({
  id: ++n,
  actorId: 1,
  actorName: "Ana",
  action: "login_success",
  entity: "user",
  entityId: "1",
  details: null,
  ip: "203.0.113.1",
  createdAt: "2026-11-20T15:00:00.000Z", // 12:00 em São Paulo
  ...over,
});

describe("filtros da auditoria", () => {
  const logs = [
    log({ actorName: "Ana" }),
    log({ actorName: "Bruno", action: "task_delegated", details: "Revisar PGR", ip: null }),
    log({ actorName: "Ana", createdAt: "2026-11-10T15:00:00.000Z" }),
  ];

  it("filtra por pessoa, ação e período", () => {
    assert.equal(filterAuditLogs(logs, { actor: "Bruno" }).length, 1);
    assert.equal(filterAuditLogs(logs, { action: "login_success" }).length, 2);
    assert.equal(filterAuditLogs(logs, { from: "2026-11-15" }).length, 2);
    assert.equal(filterAuditLogs(logs, { from: "2026-11-01", to: "2026-11-10" }).length, 1);
  });

  it("busca por texto, inclusive no IP, e lista pessoas distintas", () => {
    assert.equal(filterAuditLogs(logs, { query: "pgr" }).length, 1);
    assert.equal(filterAuditLogs(logs, { query: "203.0.113" }).length, 2);
    assert.deepEqual(distinctActors(logs), ["Ana", "Bruno"]);
  });

  it("usa a data de São Paulo no período", () => {
    const late = log({ createdAt: "2026-11-21T01:30:00.000Z" }); // 20/11 22:30 em SP
    assert.equal(filterAuditLogs([late], { to: "2026-11-20" }).length, 1);
    assert.equal(filterAuditLogs([late], { from: "2026-11-21" }).length, 0);
  });
});

describe("painel de segurança", () => {
  it("conta logins por dia e identifica fora do horário", () => {
    const s = securitySummary(
      [
        log({ createdAt: "2026-11-20T15:00:00.000Z" }), // 12h hoje
        log({ createdAt: "2026-11-20T03:00:00.000Z" }), // 00h hoje
        log({ createdAt: "2026-11-19T15:00:00.000Z" }),
        log({ createdAt: "2026-10-01T15:00:00.000Z" }), // fora da semana
      ],
      "2026-11-20"
    );
    assert.equal(s.loginsToday, 2);
    assert.equal(s.logins7d, 3);
    assert.equal(s.offHours7d, 1);
    assert.equal(s.perDay.length, 14);
    assert.equal(s.perDay.at(-1)?.count, 2);
    assert.equal(isOffHours(5), true);
    assert.equal(isOffHours(22), true);
    assert.equal(isOffHours(6), false);
  });

  it("marca IP novo só quando o usuário já tinha outro endereço", () => {
    const s = securitySummary(
      [
        log({ createdAt: "2026-11-18T15:00:00.000Z", ip: "10.0.0.1" }), // primeiro login: não é alerta
        log({ createdAt: "2026-11-19T15:00:00.000Z", ip: "10.0.0.1" }),
        log({ createdAt: "2026-11-20T15:00:00.000Z", ip: "10.0.0.9" }), // novo
        log({ createdAt: "2026-11-20T16:00:00.000Z", ip: "10.0.0.9" }), // já visto
      ],
      "2026-11-20"
    );
    assert.equal(s.newIps7d, 1);
    assert.equal(s.alerts.length, 1);
    assert.equal(s.alerts[0].log.ip, "10.0.0.9");
  });

  it("conta bloqueios da semana", () => {
    const s = securitySummary([log({ action: "login_locked" }), log({ action: "login_locked", createdAt: "2026-10-01T15:00:00.000Z" })], "2026-11-20");
    assert.equal(s.locks7d, 1);
  });
});

describe("exportação CSV", () => {
  it("gera cabeçalho, escapa aspas e neutraliza fórmulas", () => {
    const csv = auditLogsToCsv([log({ details: '=HYPERLINK("x");texto', actorName: "Ana" })]);
    const [head, row] = csv.replace("﻿", "").split("\r\n");
    assert.equal(head, "Data;Quem;Ação;Registro;Detalhes;IP");
    assert.ok(row.includes('"\'=HYPERLINK(""x"");texto"'));
    assert.ok(row.startsWith("20/11/2026"));
    assert.ok(csv.startsWith("﻿"));
  });
});
