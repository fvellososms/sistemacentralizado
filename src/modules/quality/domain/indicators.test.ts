import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  complianceByMonth,
  complianceTone,
  complianceByProject,
  lastInspectionByProject,
  lastMonths,
  lowComplianceSites,
  recurringFailures,
  monthLabel,
  omByProject,
  omIndicators,
  overallCompliance,
  periodStart,
  recencyOf,
  topFailingItems,
  type ComplianceRow,
  type FailingItemRow,
  type OmRow,
} from "./indicators.ts";

const HOJE = "2026-12-01";
const row = (over: Partial<ComplianceRow>): ComplianceRow => ({ projectId: 1, projectName: "Obra A", month: "2026-11", inspecoes: 1, conformes: 9, naoConformes: 1, ...over });

describe("meses do período", () => {
  it("lista os últimos meses, do mais antigo ao atual, virando o ano", () => {
    assert.deepEqual(lastMonths("2026-02-10", 4), ["2025-11", "2025-12", "2026-01", "2026-02"]);
    assert.equal(periodStart("2026-12-01", 6), "2026-07-01");
  });

  it("abrevia o mês", () => {
    assert.equal(monthLabel("2026-11"), "nov/26");
  });
});

describe("conformidade", () => {
  it("calcula o percentual geral e por obra, a mais baixa primeiro", () => {
    const rows = [row({}), row({ projectId: 2, projectName: "Obra B", conformes: 5, naoConformes: 5 }), row({ month: "2026-10", conformes: 10, naoConformes: 0 })];
    assert.equal(overallCompliance(rows).percentage, 80); // 24 of 30 items
    assert.equal(overallCompliance(rows, 1).percentage, 95);
    assert.deepEqual(complianceByProject(rows).map((p) => [p.projectName, p.percentage, p.inspecoes]), [["Obra B", 50, 1], ["Obra A", 95, 2]]);
  });

  it("sem itens avaliados não mostra percentual", () => {
    const vazio = row({ conformes: 0, naoConformes: 0 });
    assert.equal(overallCompliance([vazio]).percentage, null);
    assert.equal(overallCompliance([]).percentage, null);
  });

  it("monta a evolução mês a mês, mantendo meses sem inspeção", () => {
    const rows = [row({ month: "2026-10", conformes: 8, naoConformes: 2 }), row({ month: "2026-12", conformes: 10, naoConformes: 0 })];
    const serie = complianceByMonth(rows, ["2026-10", "2026-11", "2026-12"]);
    assert.deepEqual(serie.map((m) => m.percentage), [80, null, 100]);
    assert.equal(serie[1].inspecoes, 0);
  });

  it("a evolução pode ser de uma única obra", () => {
    const rows = [row({ month: "2026-11" }), row({ projectId: 2, month: "2026-11", conformes: 0, naoConformes: 10 })];
    assert.equal(complianceByMonth(rows, ["2026-11"], 2)[0].percentage, 0);
    assert.equal(complianceByMonth(rows, ["2026-11"])[0].percentage, 45);
  });
});

describe("itens que mais reprovam", () => {
  const item = (over: Partial<FailingItemRow>): FailingItemRow => ({ projectId: 1, modeloNome: "Furadeira", pergunta: "Cabo íntegro?", reprovados: 2, avaliados: 10, ...over });

  it("soma entre obras, ordena por reprovações e calcula a taxa", () => {
    const top = topFailingItems([
      item({}),
      item({ projectId: 2, reprovados: 3, avaliados: 5 }),
      item({ pergunta: "Disco protegido?", reprovados: 4, avaliados: 4 }),
    ]);
    assert.deepEqual(top.map((t) => [t.pergunta, t.reprovados, t.taxa]), [["Cabo íntegro?", 5, 33], ["Disco protegido?", 4, 100]].map(([p, r, x]) => [p, r, x]));
  });

  it("filtra por obra, ignora itens sem reprovação e respeita o limite", () => {
    const rows = [item({ projectId: 2 }), item({ pergunta: "Sem falha", reprovados: 0 }), item({ pergunta: "Outra", reprovados: 1 })];
    assert.deepEqual(topFailingItems(rows, 1).map((t) => t.pergunta), ["Outra"]);
    assert.equal(topFailingItems(rows).length, 2);
    assert.equal(topFailingItems(rows, undefined, 1).length, 1);
    assert.equal(topFailingItems(rows, 3).length, 0);
  });

  it("perguntas iguais de modelos diferentes ficam separadas", () => {
    assert.equal(topFailingItems([item({}), item({ modeloNome: "Serra" })]).length, 2);
  });
});

describe("última inspeção de cada obra", () => {
  const obras = [{ id: 1, name: "Obra A" }, { id: 2, name: "Obra B" }, { id: 3, name: "Obra C" }];

  it("classifica pela idade da última inspeção", () => {
    assert.equal(recencyOf(0), "em_dia");
    assert.equal(recencyOf(14), "em_dia");
    assert.equal(recencyOf(15), "atencao");
    assert.equal(recencyOf(30), "atencao");
    assert.equal(recencyOf(31), "atrasada");
    assert.equal(recencyOf(null), "sem_inspecao");
  });

  it("usa a data mais recente, lista obras sem inspeção e põe as mais urgentes primeiro", () => {
    const lista = lastInspectionByProject(
      obras,
      [{ projectId: 1, dataInspecao: "2026-11-20" }, { projectId: 1, dataInspecao: "2026-11-28" }, { projectId: 2, dataInspecao: "2026-09-01" }],
      HOJE
    );
    assert.deepEqual(lista.map((o) => [o.projectName, o.dias, o.situacao]), [["Obra C", null, "sem_inspecao"], ["Obra B", 91, "atrasada"], ["Obra A", 3, "em_dia"]]);
    assert.equal(lista[2].dataInspecao, "2026-11-28");
  });

  it("inspeção com data futura não dá dias negativos", () => {
    assert.equal(lastInspectionByProject([obras[0]], [{ projectId: 1, dataInspecao: "2026-12-05" }], HOJE)[0].dias, 0);
  });
});

describe("oportunidades de melhoria (OM)", () => {
  const om = (over: Partial<OmRow>): OmRow => ({ projectId: 1, projectName: "Obra A", status: "aberta", prazo: "2026-12-10", dataOcorrencia: "2026-11-20", ...over });

  it("conta abertas, vencidas e encerradas por obra, ignorando canceladas", () => {
    const lista = omByProject(
      [
        om({}),
        om({ prazo: "2026-11-25" }),
        om({ status: "encerrada", encerradaEm: "2026-11-30T10:00:00Z" }),
        om({ status: "cancelada" }),
        om({ projectId: 2, projectName: "Obra B", status: "em_tratamento" }),
        om({ projectId: 2, projectName: "Obra B", prazo: "2026-11-01" }),
        om({ projectId: 2, projectName: "Obra B", prazo: "2026-11-02" }),
      ],
      HOJE
    );
    assert.deepEqual(lista.map((o) => [o.projectName, o.abertas, o.vencidas, o.encerradas]), [["Obra B", 1, 2, 0], ["Obra A", 1, 1, 1]]);
  });

  it("registros antigos 'resolvida' contam como encerradas", () => {
    assert.equal(omByProject([om({ status: "resolvida" })], HOJE)[0].encerradas, 1);
  });

  it("indicadores gerais e por obra reaproveitam o cálculo existente", () => {
    const oms = [om({ prazo: "2026-11-25" }), om({ projectId: 2, status: "encerrada", encerradaEm: "2026-11-30T10:00:00Z", prazo: "2026-12-05" })];
    assert.equal(omIndicators(oms, HOJE).total, 2);
    assert.equal(omIndicators(oms, HOJE, 1).porSituacao.vencida, 1);
    assert.equal(omIndicators(oms, HOJE, 2).encerradasNoPrazo, 100);
  });
});

describe("faixas de cor da conformidade", () => {
  it("separa bom, atenção e crítico, sem faixa quando não há dado", () => {
    assert.equal(complianceTone(100), "bom");
    assert.equal(complianceTone(90), "bom");
    assert.equal(complianceTone(89), "atencao");
    assert.equal(complianceTone(75), "atencao");
    assert.equal(complianceTone(74), "critico");
    assert.equal(complianceTone(null), null);
  });
});

describe("alertas de qualidade", () => {
  const site = (over = {}) => ({ projectId: 1, projectName: "Obra A", percentage: 80, evaluated: 20, inspecoes: 2, ...over });

  it("obras abaixo da meta, só com amostra suficiente", () => {
    const sites = [site(), site({ projectId: 2, percentage: 95 }), site({ projectId: 3, evaluated: 4, percentage: 50 }), site({ projectId: 4, percentage: null, evaluated: 0 }), site({ projectId: 5, percentage: 90 })];
    assert.deepEqual(lowComplianceSites(sites, 90, 10).map((s) => s.projectId), [1]);
  });

  it("itens que reprovaram 3 vezes ou mais na mesma obra, o mais frequente primeiro", () => {
    const row = (over = {}) => ({ projectId: 1, modeloNome: "Furadeira", pergunta: "Cabo íntegro?", reprovados: 3, avaliados: 10, ...over });
    const lista = recurringFailures([row({ reprovados: 2 }), row({ pergunta: "B", reprovados: 5 }), row()], 3);
    assert.deepEqual(lista.map((r) => [r.pergunta, r.reprovados]), [["B", 5], ["Cabo íntegro?", 3]]);
  });
});
