import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  ANNOTATION_SHAPES_MAX,
  ANNOTATION_TEXT_MAX,
  addShape,
  arrowHead,
  cleanAnnotationText,
  isMeaningful,
  normalizeBox,
  strokeWidthFor,
  textSizeFor,
  toImagePoint,
  undoShape,
  type Shape,
} from "./annotation.ts";

describe("coordenadas da anotação", () => {
  const box = { left: 10, top: 20, width: 400, height: 300 };

  it("converte a posição da tela para pixels da imagem", () => {
    assert.deepEqual(toImagePoint(210, 170, box, 1600, 1200), { x: 800, y: 600 });
  });

  it("mantém o ponto dentro da foto", () => {
    assert.deepEqual(toImagePoint(-50, 999, box, 1600, 1200), { x: 0, y: 1200 });
  });

  it("não quebra com área de exibição vazia", () => {
    assert.deepEqual(toImagePoint(5, 5, { left: 0, top: 0, width: 0, height: 0 }, 100, 100), { x: 0, y: 0 });
  });

  it("normaliza o retângulo em qualquer direção de arraste", () => {
    assert.deepEqual(normalizeBox({ x: 50, y: 40 }, { x: 10, y: 90 }), { x: 10, y: 40, width: 40, height: 50 });
  });
});

describe("seta", () => {
  it("abre a ponta para trás, simétrica em relação ao corpo", () => {
    const [a, b] = arrowHead({ x: 0, y: 0 }, { x: 100, y: 0 }, 20);
    assert.ok(a.x < 100 && b.x < 100);
    assert.ok(Math.abs(a.x - b.x) < 1e-9);
    assert.ok(Math.abs(a.y + b.y) < 1e-9);
    assert.ok(Math.abs(Math.hypot(100 - a.x, a.y) - 20) < 1e-9);
  });
});

describe("tamanhos proporcionais", () => {
  it("o traço e o texto crescem com a foto, com mínimo", () => {
    assert.equal(strokeWidthFor(100, 80), 3);
    assert.equal(strokeWidthFor(1600, 1200), 6);
    assert.equal(textSizeFor(200, 100), 16);
    assert.equal(textSizeFor(1500, 1000), 50);
  });
});

describe("formas válidas", () => {
  const base = { color: "#e11d48", width: 4 };

  it("descarta toque acidental", () => {
    assert.equal(isMeaningful({ kind: "arrow", ...base, from: { x: 5, y: 5 }, to: { x: 6, y: 6 } }, 10), false);
    assert.equal(isMeaningful({ kind: "pen", ...base, points: [{ x: 1, y: 1 }] }, 10), false);
  });

  it("mantém arrastes e traços de tamanho útil", () => {
    assert.equal(isMeaningful({ kind: "rect", ...base, from: { x: 0, y: 0 }, to: { x: 50, y: 10 } }, 10), true);
    assert.equal(isMeaningful({ kind: "pen", ...base, points: [{ x: 0, y: 0 }, { x: 5, y: 5 }, { x: 40, y: 0 }] }, 10), true);
  });

  it("texto vazio ou só espaços não vale", () => {
    assert.equal(isMeaningful({ kind: "text", color: "#fff", size: 20, at: { x: 0, y: 0 }, text: "   " }, 10), false);
    assert.equal(isMeaningful({ kind: "text", color: "#fff", size: 20, at: { x: 0, y: 0 }, text: "Fio solto" }, 10), true);
  });

  it("limpa o texto e limita o tamanho", () => {
    assert.equal(cleanAnnotationText("  Fio \n  solto  "), "Fio solto");
    assert.equal(cleanAnnotationText("a".repeat(500)).length, ANNOTATION_TEXT_MAX);
  });
});

describe("desfazer", () => {
  const forma = (n: number): Shape => ({ kind: "rect", color: "#000", width: 3, from: { x: 0, y: 0 }, to: { x: n, y: n } });

  it("remove sempre a última forma sem alterar a lista original", () => {
    const lista = [forma(1), forma(2)];
    assert.equal(undoShape(lista).length, 1);
    assert.equal(lista.length, 2);
    assert.deepEqual(undoShape([]), []);
  });

  it("limita a quantidade de formas guardadas", () => {
    let lista: Shape[] = [];
    for (let i = 0; i < ANNOTATION_SHAPES_MAX + 5; i++) lista = addShape(lista, forma(i + 1));
    assert.equal(lista.length, ANNOTATION_SHAPES_MAX);
    assert.deepEqual(lista.at(-1), forma(ANNOTATION_SHAPES_MAX + 5));
  });
});
