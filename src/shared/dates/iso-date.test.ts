import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { addDaysIso, brDate } from "./iso-date.ts";

describe("brDate", () => {
  it("writes an ISO date in the Brazilian order", () => {
    assert.equal(brDate("2026-10-20"), "20/10/2026");
  });
});

describe("addDaysIso", () => {
  it("adds and subtracts days across months and years", () => {
    assert.equal(addDaysIso("2026-11-28", 7), "2026-12-05");
    assert.equal(addDaysIso("2026-12-31", 1), "2027-01-01");
    assert.equal(addDaysIso("2027-03-01", -1), "2027-02-28");
  });
});
