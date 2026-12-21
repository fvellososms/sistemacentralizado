import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { mergeNames } from "./companies.ts";

describe("Workspace client companies", () => {
  it("has no blank or duplicated names", () => {
    assert.deepEqual(mergeNames(["Atlas", "atlas", " ", "Beta"]), ["Atlas", "Beta"]);
    assert.deepEqual(mergeNames([]), []);
  });

  it("merges lists sorted, ignoring case, accents and extra spaces", () => {
    assert.deepEqual(
      mergeNames(["Grupo Aurora", "Atlas Logística"], ["atlas logistica", "  Beta   Ltda ", ""]),
      ["Atlas Logística", "Beta Ltda", "Grupo Aurora"]
    );
  });
});
