import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { LIMIAR_SATISFATORIA, buscarAtividades, decompor, normalizar, relevanciaDe, similaridadeTrigrama, tokens, type AtividadeIndexada } from "./search.ts";

const atividade = (id: number, nome: string, termos: string[] = []): AtividadeIndexada => ({ id, nome, categoria: null, descricao: null, termos, qtdRiscos: 1 });
const indice = [atividade(1, "Montagem de andaime", ["andaime fachadeiro"]), atividade(2, "Soldagem elétrica", ["solda", "eletrodo"]), atividade(3, "Escavação manual")];

describe("Busca de atividades da base SST", () => {
  it("normaliza acentos e pontuação e ignora palavras vazias", () => {
    assert.equal(normalizar("  Escavação, MANUAL! "), "escavacao manual");
    assert.deepEqual(tokens("fazer a escavação de valas"), ["escavaca", "vala"]);
  });

  it("separa descrições compostas em trechos", () => {
    assert.deepEqual(decompor("montar andaime e depois soldar a estrutura"), ["montar andaime", "soldar a estrutura"]);
  });

  it("encontra a atividade pelo nome, por um termo e com erro de digitação", () => {
    assert.equal(buscarAtividades("montagem de andaime", indice)[0].id, 1);
    assert.equal(buscarAtividades("vamos fazer uma solda", indice)[0].id, 2);
    assert.equal(buscarAtividades("escavacao manuall", indice)[0].id, 3);
  });

  it("texto sem palavras úteis não encontra nada", () => {
    assert.deepEqual(buscarAtividades("a de o", indice), []);
  });

  it("classifica a relevância pelo limiar e mede a similaridade", () => {
    assert.equal(relevanciaDe(0.7), "alta");
    assert.equal(relevanciaDe(LIMIAR_SATISFATORIA), "possivel");
    assert.equal(relevanciaDe(0.1), "baixa");
    assert.equal(similaridadeTrigrama("andaime", "andaime"), 1);
    assert.ok(similaridadeTrigrama("andaime", "xyz") < 0.2);
  });
});
