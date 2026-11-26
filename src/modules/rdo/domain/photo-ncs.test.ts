import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { joinPhotoNcs, splitPhotoNcs, togglePhotoNc } from "./photo-ncs.ts";

describe("não conformidades da foto", () => {
  it("lê o formato antigo (uma só) e o novo (uma por linha)", () => {
    assert.deepEqual(splitPhotoNcs("Falta de guarda-corpo"), ["Falta de guarda-corpo"]);
    assert.deepEqual(splitPhotoNcs("A\nB"), ["A", "B"]);
    assert.deepEqual(splitPhotoNcs(null), []);
  });

  it("junta sem repetir e sem quebras dentro de um item", () => {
    assert.equal(joinPhotoNcs(["A", "B\nC", "A", " "]), "A\nB C");
  });

  it("marca e desmarca um item", () => {
    assert.equal(togglePhotoNc("", "A"), "A");
    assert.equal(togglePhotoNc("A", "B"), "A\nB");
    assert.equal(togglePhotoNc("A\nB", "A"), "B");
  });
});
