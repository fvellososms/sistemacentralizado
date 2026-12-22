import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { monthStepFromSwipe, SWIPE_MIN_PX } from "./month-swipe.ts";

describe("monthStepFromSwipe", () => {
  it("arrastar para a esquerda avança um mês e para a direita volta um mês", () => {
    assert.equal(monthStepFromSwipe(-120, 5), 1);
    assert.equal(monthStepFromSwipe(120, -5), -1);
  });

  it("ignora movimentos menores que a distância mínima", () => {
    assert.equal(monthStepFromSwipe(-(SWIPE_MIN_PX - 1), 0), 0);
    assert.equal(monthStepFromSwipe(SWIPE_MIN_PX - 1, 0), 0);
  });

  it("ignora movimentos mais verticais, que são rolagem da página", () => {
    assert.equal(monthStepFromSwipe(-80, 200), 0);
    assert.equal(monthStepFromSwipe(80, -150), 0);
  });
});
