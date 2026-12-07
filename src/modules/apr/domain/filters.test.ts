import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { FILTER_TEXT_MAX, normalizeFiltros } from "./filters.ts";

describe("Filtros da lista de APRs", () => {
  it("mantém filtros válidos", () => {
    assert.deepEqual(normalizeFiltros({ obraId: "7", status: "aprovada", atividade: " solda ", de: "2026-01-02", ate: "2026-02-03", q: "bloco" }), {
      obraId: 7, status: "aprovada", atividade: "solda", de: "2026-01-02", ate: "2026-02-03", q: "bloco",
    });
  });

  it("ignora o que não é válido em vez de falhar", () => {
    const f = normalizeFiltros({ obraId: "abc", status: "hackeada", de: "2026-13-45", ate: "2026-02-30", q: "   ", atividade: 5 });
    assert.deepEqual(f, { obraId: undefined, status: undefined, atividade: undefined, de: undefined, ate: undefined, q: undefined });
    assert.equal(normalizeFiltros({ obraId: -3 }).obraId, undefined);
  });

  it("limita o tamanho do texto de busca", () => {
    assert.equal(normalizeFiltros({ q: "a".repeat(FILTER_TEXT_MAX + 50) }).q?.length, FILTER_TEXT_MAX);
  });
});
