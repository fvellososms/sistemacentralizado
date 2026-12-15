import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { decideDispatch, lastFriday } from "./schedule.ts";

describe("Weekly report schedule", () => {
  it("finds the last Friday", () => {
    assert.equal(lastFriday("2026-12-11"), "2026-12-11"); // Friday
    assert.equal(lastFriday("2026-12-12"), "2026-12-11"); // Saturday
    assert.equal(lastFriday("2026-12-13"), "2026-12-11"); // Sunday
    assert.equal(lastFriday("2026-12-17"), "2026-12-11"); // Thursday
    assert.equal(lastFriday("2026-12-18"), "2026-12-18");
    assert.equal(lastFriday("2027-01-01"), "2027-01-01"); // across the year
    assert.equal(lastFriday("2027-01-04"), "2027-01-01");
  });

  it("sends on Friday", () => {
    assert.deepEqual(decideDispatch({ today: "2026-12-11", sent: [], failed: [] }), { action: "send", friday: "2026-12-11", late: false });
  });

  it("does not send twice", () => {
    assert.equal(decideDispatch({ today: "2026-12-11", sent: ["2026-12-11"], failed: [] }).action, "skip");
    assert.equal(decideDispatch({ today: "2026-12-14", sent: ["2026-12-11"], failed: [] }).action, "skip");
  });

  it("tries again every day after a failure, until the next Friday", () => {
    for (const today of ["2026-12-12", "2026-12-13", "2026-12-14", "2026-12-17"]) {
      assert.deepEqual(decideDispatch({ today, sent: [], failed: ["2026-12-11"] }), { action: "send", friday: "2026-12-11", late: true });
    }
    // the next Friday is a new report
    assert.deepEqual(decideDispatch({ today: "2026-12-18", sent: [], failed: ["2026-12-11"] }), { action: "send", friday: "2026-12-18", late: false });
  });

  it("catches up a Friday on which the job did not run at all", () => {
    assert.deepEqual(decideDispatch({ today: "2026-12-12", sent: ["2026-12-04"], failed: [] }), { action: "send", friday: "2026-12-11", late: true });
  });

  it("waits for the first Friday when it has never run", () => {
    assert.equal(decideDispatch({ today: "2026-12-14", sent: [], failed: [] }).action, "skip");
  });
});
