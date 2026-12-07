import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parseBaseItem } from "./base-items.ts";

const falha = (r: ReturnType<typeof parseBaseItem>) => (r.ok ? null : [r.status, r.error]);

describe("Itens da base de conhecimento (SST)", () => {
  it("atividade: limpa textos, remove termos repetidos e corrige níveis desconhecidos", () => {
    const r = parseBaseItem("atividade", {
      nome: "  Solda  ",
      categoria: " ",
      termos: [" solda ", "solda", "", "eletrodo"],
      riscos: [{ riscoId: 3, probabilidade: "alta", severidade: "estranha" }],
    });
    assert.ok(r.ok && r.tipo === "atividade");
    assert.equal(r.item.nome, "Solda");
    assert.equal(r.item.categoria, null);
    assert.equal(r.item.ativo, true);
    assert.deepEqual(r.item.termos, ["solda", "eletrodo"]);
    assert.deepEqual(r.item.riscos, [{ riscoId: 3, probabilidade: "alta", severidade: "moderada" }]);
  });

  it("recusa nome vazio, listas fora do formato e ids inválidos", () => {
    assert.deepEqual(falha(parseBaseItem("atividade", { nome: " " })), [422, "Informe o nome da atividade."]);
    assert.deepEqual(falha(parseBaseItem("atividade", { nome: "A", riscos: [{ riscoId: "x" }] })), [422, "Risco inválido na atividade."]);
    assert.deepEqual(falha(parseBaseItem("atividade", { nome: "A", id: -1 })), [400, "Dados inválidos."]);
    assert.deepEqual(falha(parseBaseItem("risco", { nome: "R", nrIds: "NR-18" })), [422, "Normas inválidas no risco."]);
    assert.deepEqual(falha(parseBaseItem("risco", { nome: "" })), [422, "Informe o nome do risco."]);
  });

  it("risco: junta normas repetidas e marca como obrigatória só a medida marcada", () => {
    const r = parseBaseItem("risco", { nome: "Queda", nrIds: [1, 1, 2], controles: [{ controleId: 5, obrigatorio: true }, { controleId: 6 }] });
    assert.ok(r.ok && r.tipo === "risco");
    assert.deepEqual(r.item.nrIds, [1, 2]);
    assert.deepEqual(r.item.controles, [{ controleId: 5, obrigatorio: true }, { controleId: 6, obrigatorio: false }]);
  });

  it("medida de controle exige um tipo válido (antes um tipo inválido virava erro 500 do banco)", () => {
    assert.deepEqual(falha(parseBaseItem("controle", { nome: "Guarda-corpo", tipoControle: "magia" })), [422, "Escolha o tipo da medida de controle."]);
    const ok = parseBaseItem("controle", { nome: "Guarda-corpo", tipoControle: "engenharia", ativo: false });
    assert.ok(ok.ok && ok.tipo === "controle" && ok.item.ativo === false);
  });

  it("termo e busca revisada exigem os ids; tipo desconhecido é recusado", () => {
    assert.deepEqual(falha(parseBaseItem("termo", { termo: "x" })), [422, "Escolha a atividade do termo."]);
    assert.deepEqual(falha(parseBaseItem("termo", { atividadeId: 1, termo: " " })), [422, "Informe o termo."]);
    assert.ok(parseBaseItem("termo", { atividadeId: 1, termo: "andaime", buscaId: 4 }).ok);
    assert.deepEqual(falha(parseBaseItem("busca_revisada", {})), [400, "Dados inválidos."]);
    assert.deepEqual(falha(parseBaseItem("outro", {})), [400, "Tipo inválido."]);
    assert.deepEqual(falha(parseBaseItem("atividade", null)), [400, "Dados inválidos."]);
  });
});
