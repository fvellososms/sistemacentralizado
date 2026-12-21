import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { lastAttempt } from "./attempts.ts";

describe("lastAttempt", () => {
  it("is null without attempts", () => assert.equal(lastAttempt([]), null));
  it("shows the newest attempt, manual or automatic", () => {
    const a = lastAttempt([
      { action: "weekly_report_failed", createdAt: "2026-12-21T11:20:00Z", details: "Falha automática" },
      { action: "weekly_report_manual", createdAt: "2026-12-21T18:05:00Z", details: "Não enviado: o Gmail recusou a senha." },
      { action: "weekly_report_sent", createdAt: "2026-12-14T11:00:00Z", details: "ok" },
    ]);
    assert.deepEqual(a, { at: "2026-12-21T18:05:00.000Z".replace(".000", ""), manual: true, ok: false, detail: "Não enviado: o Gmail recusou a senha." });
  });
  it("counts a manual send that went out as success", () => {
    assert.equal(lastAttempt([{ action: "weekly_report_manual", createdAt: "2026-12-21T18:05:00Z", details: "Enviado para x@y.com." }])?.ok, true);
  });
  it("ignores unrelated audit entries", () => {
    assert.equal(lastAttempt([{ action: "login_success", createdAt: "2026-12-21T18:05:00Z", details: null }]), null);
  });
});
