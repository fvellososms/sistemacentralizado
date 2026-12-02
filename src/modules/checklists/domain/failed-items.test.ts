import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { OM_PRAZO_DIAS, OM_TITULO_MAX, addDays, buildOmFromFailedItem, failedItems, omOrigem, type InspecaoContexto } from "./failed-items.ts";
import { validateNaoConformidade } from "../../quality/domain/non-conformities.ts";

const ctx: InspecaoContexto = {
  inspecaoId: 12,
  modeloNome: "Checklist - Furadeira",
  dataInspecao: "2026-11-20",
  projectId: 3,
  projectName: "Obra Centro",
  numero: "FV-001",
  tag: "FUR-07",
  local: "Bloco B",
  objeto: "",
  inspetor: "Ana",
};
const responsavel = { nome: "Carlos Gestor", email: "carlos@example.com" };

describe("itens reprovados do checklist", () => {
  it("separa só os 'Não conforme', guardando a posição de cada um", () => {
    const itens = failedItems([
      { pergunta: "Cabo íntegro?", resposta: "Conforme", comentario: "" },
      { pergunta: "  Disco protegido? ", resposta: "Não conforme", comentario: " sem proteção " },
      { pergunta: "Aterramento?", resposta: "Não se aplica", comentario: "" },
      { pergunta: "Chave de partida?", resposta: "Não conforme", comentario: "" },
    ]);
    assert.deepEqual(itens, [
      { ordem: 2, pergunta: "Disco protegido?", comentario: "sem proteção" },
      { ordem: 4, pergunta: "Chave de partida?", comentario: "" },
    ]);
  });

  it("sem itens reprovados não há OM", () => {
    assert.deepEqual(failedItems([{ pergunta: "A?", resposta: "Conforme", comentario: "" }]), []);
  });

  it("a chave de origem é estável por inspeção e item", () => {
    assert.equal(omOrigem(12, 2), "insp:12:2");
    assert.equal(omOrigem(12, 2), omOrigem(12, 2));
    assert.notEqual(omOrigem(12, 2), omOrigem(12, 3));
  });
});

describe("OM gerada por item reprovado", () => {
  const item = { ordem: 2, pergunta: "Disco protegido?", comentario: "sem proteção" };

  it("gera uma OM válida pelas regras do formulário de OM", () => {
    const om = buildOmFromFailedItem(ctx, item, responsavel, "2026-11-21");
    assert.equal(validateNaoConformidade(om, "2026-11-21").isValid, true);
    assert.equal(om.tipo, "sst");
    assert.equal(om.dataOcorrencia, "2026-11-20");
    assert.equal(om.prazo, addDays("2026-11-20", OM_PRAZO_DIAS));
    assert.equal(om.localObra, "Bloco B");
    assert.equal(om.requisitoViolado, "Disco protegido?");
    assert.match(om.descricao, /Comentário do inspetor: sem proteção/);
    assert.match(om.descricao, /FUR-07/);
  });

  it("nunca usa data futura de ocorrência", () => {
    const om = buildOmFromFailedItem({ ...ctx, dataInspecao: "2026-12-30" }, item, responsavel, "2026-11-21");
    assert.equal(om.dataOcorrencia, "2026-11-21");
    assert.equal(validateNaoConformidade(om, "2026-11-21").isValid, true);
  });

  it("sem local nem objeto, usa o nome da obra", () => {
    assert.equal(buildOmFromFailedItem({ ...ctx, local: "" }, item, responsavel, "2026-11-21").localObra, "Obra Centro");
  });

  it("limita o título ao tamanho aceito", () => {
    const om = buildOmFromFailedItem(ctx, { ...item, pergunta: "x".repeat(600) }, responsavel, "2026-11-21");
    assert.ok(om.titulo.length <= OM_TITULO_MAX);
    assert.ok(om.titulo.endsWith("…"));
  });

  it("calcula prazo atravessando o fim do mês", () => {
    assert.equal(addDays("2026-11-28", 7), "2026-12-05");
  });
});
