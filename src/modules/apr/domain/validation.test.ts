import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { validarDraft } from "./validation.ts";
import type { AprDraft, AtividadeDraft } from "./types.ts";

const atividade = (over: Partial<AtividadeDraft> = {}): AtividadeDraft => ({
  key: "a1", nome: "Solda", categoria: null, atividadeOrigemId: 1, origem: "base",
  riscos: [{ key: "r1", nome: "Queimadura", nrs: [], probabilidade: "media", severidade: "moderada", selecionado: true, revisado: true, riscoOrigemId: 1, origem: "base",
    controles: [{ key: "c1", nome: "Luva", tipoControle: "epi", obrigatorio: false, selecionado: true, controleOrigemId: 1, origem: "base" }] }],
  ...over,
});
const draft = (over: Partial<AprDraft> = {}): AprDraft => ({
  id: null, codigo: null, status: "rascunho", obraId: 1, localObra: "Bloco A", responsavel: "Ana", equipe: "", dataExecucao: "2026-12-10",
  descricaoServico: "Soldagem de estrutura metálica", etapaAtual: 1, revisadaPeloAutor: false, atividades: [atividade()], ...over,
});

describe("Validação do rascunho da APR por etapa", () => {
  it("etapa 1 pede local, data e uma descrição com detalhe", () => {
    assert.deepEqual(Object.keys(validarDraft(draft({ localObra: " ", dataExecucao: "", descricaoServico: "" }), 1)).sort(), ["dataExecucao", "descricaoServico", "localObra"]);
    assert.match(validarDraft(draft({ descricaoServico: "curta" }), 1).descricaoServico, /mínimo 10/);
    assert.deepEqual(validarDraft(draft(), 3), {});
  });

  it("etapa 2 pede atividade, riscos avaliados e sem repetição", () => {
    assert.ok(validarDraft(draft({ atividades: [] }), 2).atividades);
    assert.match(validarDraft(draft({ atividades: [atividade(), atividade({ key: "a2" })] }), 2).atividades, /mais de uma vez/);
    const pendente = atividade();
    pendente.riscos[0].revisado = false;
    assert.ok(validarDraft(draft({ atividades: [pendente] }), 2).riscos_a1);
    const semRisco = atividade();
    semRisco.riscos[0].selecionado = false;
    assert.ok(validarDraft(draft({ atividades: [semRisco] }), 2).riscos_vazio_a1);
  });

  it("etapa 3 pede medida de controle e justificativa para medida obrigatória removida", () => {
    const sem = atividade();
    sem.riscos[0].controles[0].selecionado = false;
    assert.ok(validarDraft(draft({ atividades: [sem] }), 3).controles_r1);
    const obrig = atividade();
    obrig.riscos[0].controles = [
      { key: "c1", nome: "Guarda-corpo", tipoControle: "engenharia", obrigatorio: true, selecionado: false, controleOrigemId: 1, origem: "base" },
      { key: "c2", nome: "Luva", tipoControle: "epi", obrigatorio: false, selecionado: true, controleOrigemId: 2, origem: "base" },
    ];
    assert.ok(validarDraft(draft({ atividades: [obrig] }), 3).justificativa_c1);
    obrig.riscos[0].controles[0].justificativa = "Não se aplica neste serviço";
    assert.deepEqual(validarDraft(draft({ atividades: [obrig] }), 3), {});
  });
});
