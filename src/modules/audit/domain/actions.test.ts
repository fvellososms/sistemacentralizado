import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { isRepeatedEntry, type AuditEntry } from "./actions.ts";

describe("registros repetidos da auditoria", () => {
  const now = new Date("2026-11-26T12:00:00Z");
  const entry: AuditEntry = { actorId: 1, action: "apr_updated", entity: "apr", entityId: 7 };
  const past = (minutes: number, over = {}) => ({ actorId: 1, action: "apr_updated", entityId: "7", createdAt: new Date(now.getTime() - minutes * 60_000), ...over });

  it("reconhece a mesma pessoa, ação e registro dentro do intervalo", () => {
    assert.equal(isRepeatedEntry([past(3)], entry, now, 10), true);
  });

  it("não junta fora do intervalo, nem outra pessoa, ação ou registro", () => {
    const others = [past(11), past(1, { actorId: 2 }), past(1, { action: "apr_created" }), past(1, { entityId: "8" })];
    assert.equal(isRepeatedEntry(others, entry, now, 10), false);
  });
});
