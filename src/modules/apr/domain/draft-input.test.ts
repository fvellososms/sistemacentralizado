import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { DRAFT_LIMITS, parseAprDraft } from "./draft-input.ts";

const controle = (over = {}) => ({ key: "c1", nome: "Cinto", tipoControle: "epi", obrigatorio: true, selecionado: true, controleOrigemId: 4, origem: "base", ...over });
const risco = (over = {}) => ({ key: "r1", nome: "Queda", nrs: ["NR-35"], probabilidade: "alta", severidade: "grave", selecionado: true, revisado: true, riscoOrigemId: 2, origem: "base", controles: [controle()], ...over });
const atividade = (over = {}) => ({ key: "a1", nome: "Trabalho em altura", categoria: "Altura", atividadeOrigemId: 1, origem: "base", riscos: [risco()], ...over });
const rascunho = (over = {}) => ({
  id: 99, codigo: "X", status: "aprovada", obraId: 3, localObra: "Bloco A", responsavel: "Ana", equipe: "", dataExecucao: "2026-12-10",
  descricaoServico: "Pintura da fachada", etapaAtual: 2, revisadaPeloAutor: false, atividades: [atividade()], ...over,
});

describe("Rascunho da APR recebido pela API", () => {
  it("aceita o rascunho do assistente e ignora id, código e status vindos de fora", () => {
    const r = parseAprDraft(rascunho());
    assert.ok(r.ok);
    assert.equal(r.draft.id, null);
    assert.equal(r.draft.codigo, null);
    assert.equal(r.draft.status, "rascunho");
    assert.equal(r.draft.atividades[0].riscos[0].controles[0].tipoControle, "epi");
  });

  it("aceita rascunho sem atividades e campos opcionais ausentes", () => {
    const r = parseAprDraft({ localObra: "", responsavel: "Ana", descricaoServico: "", revisadaPeloAutor: false });
    assert.ok(r.ok);
    assert.deepEqual([r.draft.equipe, r.draft.dataExecucao, r.draft.etapaAtual, r.draft.obraId], ["", "", 1, null]);
  });

  it("recusa formatos impossíveis", () => {
    assert.equal(parseAprDraft(null).ok, false);
    assert.equal(parseAprDraft([]).ok, false);
    assert.equal(parseAprDraft(rascunho({ localObra: 5 })).ok, false);
    assert.equal(parseAprDraft(rascunho({ dataExecucao: "amanhã" })).ok, false);
    assert.equal(parseAprDraft(rascunho({ dataExecucao: "2026-02-30" })).ok, false);
    assert.equal(parseAprDraft(rascunho({ revisadaPeloAutor: "sim" })).ok, false);
    assert.equal(parseAprDraft(rascunho({ obraId: "3" })).ok, false);
  });

  it("recusa itens com valores fora do vocabulário (antes viravam erro do banco)", () => {
    assert.equal(parseAprDraft(rascunho({ atividades: [atividade({ riscos: [risco({ probabilidade: "certa" })] })] })).ok, false);
    assert.equal(parseAprDraft(rascunho({ atividades: [atividade({ riscos: [risco({ controles: [controle({ tipoControle: "magia" })] })] })] })).ok, false);
    assert.equal(parseAprDraft(rascunho({ atividades: [atividade({ origem: "outra" })] })).ok, false);
    assert.equal(parseAprDraft(rascunho({ atividades: [atividade({ nome: "  " })] })).ok, false);
    assert.equal(parseAprDraft(rascunho({ atividades: ["texto"] })).ok, false);
  });

  it("limita a quantidade de itens", () => {
    const muitas = Array.from({ length: DRAFT_LIMITS.atividades + 1 }, () => atividade());
    assert.equal(parseAprDraft(rascunho({ atividades: muitas })).ok, false);
  });
});
