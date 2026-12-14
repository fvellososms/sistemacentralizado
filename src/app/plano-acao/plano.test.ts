import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ETAPAS, TODAS_AS_ACOES, alternar, filtrarAcoes, lerSalvo, prazoLegivel, progresso, serializar } from "./plano.ts";

describe("Plano de Ação – Maturidade Digital", () => {
  it("o plano tem 5 etapas e 25 ações, com ids únicos", () => {
    assert.deepEqual(ETAPAS.map((e) => e.acoes.length), [7, 7, 4, 4, 3]);
    assert.equal(TODAS_AS_ACOES.length, 25);
    assert.equal(new Set(TODAS_AS_ACOES.map((a) => a.id)).size, 25);
    for (const a of TODAS_AS_ACOES) assert.ok(a.descricao && a.responsavel && a.prazo, a.id);
  });

  it("escreve o prazo em semanas", () => {
    assert.equal(prazoLegivel("S1–S3"), "Semanas 1 a 3");
    assert.equal(prazoLegivel("S8 e S12"), "Semanas 8 e 12");
    assert.equal(prazoLegivel("S1"), "Semana 1");
    assert.equal(prazoLegivel("sem prazo"), "sem prazo");
    for (const a of TODAS_AS_ACOES) assert.match(prazoLegivel(a.prazo), /^Semanas? \d/, a.id);
  });

  it("calcula o progresso geral e por etapa", () => {
    const feitas = new Set(["P1", "P2", "P3", "E2"]);
    assert.deepEqual(progresso(TODAS_AS_ACOES, feitas), { feitas: 4, total: 25, percentual: 16 });
    assert.deepEqual(progresso(ETAPAS[0].acoes, feitas), { feitas: 3, total: 7, percentual: 43 });
    assert.deepEqual(progresso(ETAPAS[1].acoes, feitas), { feitas: 0, total: 7, percentual: 0 });
    assert.deepEqual(progresso(TODAS_AS_ACOES, new Set(TODAS_AS_ACOES.map((a) => a.id))), { feitas: 25, total: 25, percentual: 100 });
    assert.equal(progresso([], new Set()).percentual, 0);
  });

  it("marca, desmarca e ignora ids que não existem", () => {
    const um = alternar(new Set(), "P1");
    assert.ok(um.has("P1"));
    assert.ok(!alternar(um, "P1").has("P1"));
    assert.equal(alternar(new Set(), "ZZ").size, 0);
    assert.equal(um.size, 1); // o conjunto original não é alterado
  });

  it("filtra todas, pendentes e concluídas", () => {
    const feitas = new Set(["P1", "P2"]);
    const etapa = ETAPAS[0].acoes;
    assert.equal(filtrarAcoes(etapa, feitas, "todas").length, 7);
    assert.deepEqual(filtrarAcoes(etapa, feitas, "concluidas").map((a) => a.id), ["P1", "P2"]);
    assert.equal(filtrarAcoes(etapa, feitas, "pendentes").length, 5);
  });

  it("guarda e lê de volta, e nunca quebra com dado ruim", () => {
    const feitas = new Set(["E2", "P1", "T3"]);
    assert.equal(serializar(feitas), '{"v":1,"feitas":["P1","E2","T3"]}');
    assert.deepEqual([...lerSalvo(serializar(feitas))].sort(), ["E2", "P1", "T3"]);
    assert.equal(lerSalvo(null).size, 0);
    assert.equal(lerSalvo("").size, 0);
    assert.equal(lerSalvo("{quebrado").size, 0);
    assert.equal(lerSalvo('{"feitas":"P1"}').size, 0);
    assert.equal(lerSalvo("[1,2]").size, 0);
    assert.deepEqual([...lerSalvo('{"v":1,"feitas":["P1","XX",7,null]}')], ["P1"]);
  });
});
