import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  INSPECTION_ALERT_DAYS,
  NOVIDADES_A_PARTIR,
  buildAprDecidedNotice,
  buildAprSubmittedNotices,
  buildDueSoonNotices,
  buildInspectionOverdueNotices,
  buildLowComplianceNotices,
  buildNovidadeNotices,
  buildOmEventNotice,
  buildRecurringFailureNotices,
  buildReminderNotice,
  buildStalledTaskNotices,
  buildTaskAssignedNotice,
  buildTaskChangeNotices,
  buildTaskDeletedNotice,
  buildUserAccountNotices,
  buildUserLockedNotices,
  buildWeeklySummaryNotices,
  buildWeeklyReportFailureNotices,
  buildWeeklyReportRecoveredNotices,
  detectTaskChanges,
  dueReminders,
  isFriday,
  summarizeWeek,
  weekStart,
} from "./triggers.ts";
import type { BoardTask } from "./notifications.ts";

const HOJE = "2026-12-01"; // Tuesday
const ana = { id: 2, name: "Ana" };
const clara = { id: 1, name: "Clara" };
const task = (id: number, over: Partial<BoardTask> = {}): BoardTask => ({
  id, title: `Tarefa ${id}`, collaboratorId: 2, collaborator: "Ana", stage: "todo", dueDate: "2026-12-01", createdAt: "2026-11-01T12:00:00Z", ...over,
});

describe("tarefa atribuída", () => {
  it("avisa o novo responsável, com o prazo", () => {
    const [n] = buildTaskAssignedNotice({ title: "Revisar", dueDate: "2026-12-10" }, clara, 2);
    assert.equal(n.usuarioId, 2);
    assert.match(n.titulo, /Clara atribuiu uma tarefa a você/);
    assert.match(n.texto, /prazo em 10\/12\/2026/);
  });

  it("não avisa quem cria a tarefa para si mesmo", () => {
    assert.deepEqual(buildTaskAssignedNotice({ title: "x", dueDate: null }, ana, 2), []);
  });
});

describe("prazo alterado e tarefa reaberta", () => {
  it("detecta mudança de prazo e saída de 'Feito!'", () => {
    assert.deepEqual(detectTaskChanges({ stage: "todo", dueDate: "2026-12-01" }, { stage: "todo", dueDate: "2026-12-01" }), []);
    assert.deepEqual(detectTaskChanges({ stage: "todo", dueDate: null }, { stage: "todo", dueDate: "2026-12-05" }), [{ kind: "prazo", from: null, to: "2026-12-05" }]);
    assert.deepEqual(detectTaskChanges({ stage: "done", dueDate: "2026-12-01" }, { stage: "doing", dueDate: "2026-12-01" }), [{ kind: "reaberta" }]);
    assert.equal(detectTaskChanges({ stage: "done", dueDate: "2026-12-01" }, { stage: "todo", dueDate: "2026-12-09" }).length, 2);
    assert.deepEqual(detectTaskChanges({ stage: "todo", dueDate: "2026-12-01" }, { stage: "done", dueDate: "2026-12-01" }), []);
  });

  it("avisa responsável e gestores, menos quem fez a mudança", () => {
    const notices = buildTaskChangeNotices({ title: "Revisar" }, [{ kind: "prazo", from: "2026-12-01", to: "2026-12-08" }], ana, 2, [1, 9]);
    assert.deepEqual(notices.map((n) => n.usuarioId).sort(), [1, 9]);
    assert.match(notices[0].texto, /De 01\/12\/2026 para 08\/12\/2026, por Ana/);
    const reaberta = buildTaskChangeNotices({ title: "Revisar" }, [{ kind: "reaberta" }], clara, 2, [1, 9]);
    assert.deepEqual(reaberta.map((n) => n.usuarioId).sort(), [2, 9]);
    assert.match(reaberta[0].titulo, /Tarefa reaberta/);
  });

  it("prazo removido é descrito como 'sem prazo'", () => {
    const [n] = buildTaskChangeNotices({ title: "x" }, [{ kind: "prazo", from: "2026-12-01", to: null }], clara, 2, []);
    assert.match(n.texto, /para sem prazo/);
  });
});

describe("tarefa excluída", () => {
  it("avisa o responsável quando outra pessoa exclui", () => {
    const [n] = buildTaskDeletedNotice({ title: "Revisar", collaboratorId: 2 }, clara);
    assert.equal(n.usuarioId, 2);
    assert.match(n.titulo, /Clara excluiu uma tarefa sua/);
  });

  it("não avisa quando o próprio responsável exclui, nem tarefa sem responsável", () => {
    assert.deepEqual(buildTaskDeletedNotice({ title: "x", collaboratorId: 2 }, ana), []);
    assert.deepEqual(buildTaskDeletedNotice({ title: "x", collaboratorId: null }, ana), []);
  });
});

describe("tarefas paradas", () => {
  it("resume para o responsável e para os gestores", () => {
    const stalled = [
      { id: 1, title: "A", collaboratorId: 2, collaborator: "Ana", idleDays: 9 },
      { id: 2, title: "B", collaboratorId: 2, collaborator: "Ana", idleDays: 20 },
      { id: 3, title: "C", collaboratorId: 3, collaborator: "Beto", idleDays: 7 },
    ];
    const notices = buildStalledTaskNotices(stalled, [1]);
    assert.equal(notices.length, 3);
    assert.match(notices.find((n) => n.usuarioId === 2)!.titulo, /2 tarefas paradas/);
    assert.match(notices.find((n) => n.usuarioId === 2)!.texto, /“B”.*20 dias/);
    const gestor = notices.find((n) => n.usuarioId === 1)!;
    assert.match(gestor.titulo, /3 tarefas paradas na equipe/);
    assert.equal(gestor.texto, "Ana (2), Beto (1)");
    assert.equal(gestor.chave, "paradas-equipe");
  });

  it("sem tarefas paradas não gera nada", () => {
    assert.deepEqual(buildStalledTaskNotices([], [1]), []);
  });
});

describe("tarefas perto do prazo", () => {
  it("avisa quem tem tarefa vencendo hoje ou amanhã, ignorando concluídas e outras datas", () => {
    const notices = buildDueSoonNotices(
      [
        task(1),
        task(2, { dueDate: "2026-12-02" }),
        task(3, { dueDate: "2026-12-02" }),
        task(4, { dueDate: "2026-12-03" }),
        task(5, { stage: "done" }),
        task(6, { dueDate: "2026-11-30" }),
        task(7, { collaboratorId: 3, dueDate: "2026-12-02" }),
      ],
      HOJE
    );
    assert.equal(notices.length, 2);
    const doAna = notices.find((n) => n.usuarioId === 2)!;
    assert.match(doAna.texto, /1 vence hoje e 2 vencem amanhã/);
    assert.match(notices.find((n) => n.usuarioId === 3)!.texto, /Uma tarefa: 1 vence amanhã/);
  });
});

describe("OM encerrada, reaberta ou prorrogada", () => {
  const om = { numero: "OM-0007", titulo: "Disco sem proteção" };

  it("avisa quem registrou, com o detalhe", () => {
    const [n] = buildOmEventNotice(om, "prazo_prorrogado", clara, 2, "De 10/12/2026 para 20/12/2026");
    assert.equal(n.usuarioId, 2);
    assert.match(n.titulo, /A OM-0007 teve o prazo prorrogado/);
    assert.match(n.texto, /por Clara\. De 10\/12/);
    assert.match(buildOmEventNotice(om, "encerrada", clara, 2)[0].titulo, /foi encerrada/);
    assert.match(buildOmEventNotice(om, "reaberta", clara, 2)[0].titulo, /reaberto/);
  });

  it("não avisa quem fez a ação, nem OM sem registrante conhecido", () => {
    assert.deepEqual(buildOmEventNotice(om, "encerrada", clara, 1), []);
    assert.deepEqual(buildOmEventNotice(om, "encerrada", clara, null), []);
  });
});

describe("alertas de qualidade aos gestores", () => {
  it("obras sem inspeção: um resumo por gestor", () => {
    const notices = buildInspectionOverdueNotices([{ projectName: "Obra A", dias: 45 }, { projectName: "Obra B", dias: 31 }], [1, 9]);
    assert.equal(notices.length, 2);
    assert.match(notices[0].titulo, new RegExp(`2 obras sem inspeção há mais de ${INSPECTION_ALERT_DAYS} dias`));
    assert.equal(notices[0].texto, "Obra A (45 dias), Obra B (31 dias)");
    assert.deepEqual(buildInspectionOverdueNotices([], [1]), []);
  });

  it("conformidade abaixo da meta", () => {
    const [n] = buildLowComplianceNotices([{ projectName: "Obra A", percentage: 72 }], [1]);
    assert.match(n.titulo, /1 obra com conformidade abaixo da meta de 90%/);
    assert.equal(n.texto, "Obra A (72%)");
    assert.deepEqual(buildLowComplianceNotices([], [1]), []);
  });

  it("itens que reprovam repetidamente", () => {
    const [n] = buildRecurringFailureNotices([{ projectName: "Obra A", pergunta: "Disco protegido?", reprovados: 4 }], [1]);
    assert.match(n.titulo, /1 item reprovou 3 vezes ou mais/);
    assert.equal(n.texto, "Disco protegido? — Obra A (4×)");
    assert.deepEqual(buildRecurringFailureNotices([], [1]), []);
  });
});

describe("APR", () => {
  it("enviada para aprovação avisa os gestores, menos o autor", () => {
    const notices = buildAprSubmittedNotices({ codigo: "APR-12" }, "Obra A", clara, [1, 9]);
    assert.deepEqual(notices.map((n) => n.usuarioId), [9]);
    assert.match(notices[0].titulo, /APR APR-12 aguardando aprovação/);
  });

  it("aprovada ou reprovada avisa o autor, com o motivo da reprovação", () => {
    const [aprovada] = buildAprDecidedNotice({ codigo: "APR-12" }, "aprovada", clara, 2);
    assert.match(aprovada.titulo, /Sua APR APR-12 foi aprovada/);
    const [reprovada] = buildAprDecidedNotice({ codigo: "APR-12" }, "reprovada", clara, 2, " faltou o EPI ");
    assert.match(reprovada.texto, /Motivo: faltou o EPI/);
    assert.deepEqual(buildAprDecidedNotice({ codigo: "APR-12" }, "aprovada", clara, null), []);
    assert.deepEqual(buildAprDecidedNotice({ codigo: "APR-12" }, "aprovada", ana, 2), []);
  });
});

describe("contas de usuário", () => {
  it("bloqueio avisa todos os gestores", () => {
    const notices = buildUserLockedNotices(ana, 15, [1, 9]);
    assert.equal(notices.length, 2);
    assert.match(notices[0].titulo, /Ana foi bloqueado\(a\)/);
  });

  it("criado ou desativado avisa os gestores, menos quem fez", () => {
    assert.deepEqual(buildUserAccountNotices("criado", ana, clara, [1, 9]).map((n) => n.usuarioId), [9]);
    assert.match(buildUserAccountNotices("desativado", ana, clara, [9])[0].titulo, /Usuário desativado: Ana/);
  });
});

describe("lembretes pessoais", () => {
  const r = (id: number, over = {}) => ({ id, title: `L${id}`, date: HOJE, time: null as string | null, done: false, ...over });

  it("chegam na hora marcada, ou o dia todo quando sem horário", () => {
    const lista = [r(1, { time: "09:30" }), r(2, { time: "15:00" }), r(3), r(4, { done: true }), r(5, { date: "2026-12-02" }), r(6, { date: "2026-11-30" })];
    assert.deepEqual(dueReminders(lista, HOJE, "10:00").map((x) => x.id), [1, 3]);
    assert.deepEqual(dueReminders(lista, HOJE, "15:00").map((x) => x.id), [1, 2, 3]);
  });

  it("o aviso é único por lembrete", () => {
    const n = buildReminderNotice(2, { id: 7, title: "Ligar para o cliente", time: "09:30" });
    assert.equal(n.chave, "lembrete:7");
    assert.equal(n.unica, true);
    assert.match(n.titulo, /Lembrete das 09:30/);
    assert.match(buildReminderNotice(2, { id: 8, title: "x", time: null }).titulo, /Lembrete de hoje/);
  });
});

describe("resumo semanal", () => {
  it("acha a segunda-feira e a sexta", () => {
    assert.equal(weekStart("2026-12-01"), "2026-11-30"); // Tuesday
    assert.equal(weekStart("2026-11-30"), "2026-11-30"); // Monday
    assert.equal(weekStart("2026-12-06"), "2026-11-30"); // Sunday
    assert.equal(isFriday("2026-12-04"), true);
    assert.equal(isFriday("2026-12-03"), false);
  });

  it("soma o que aconteceu na semana e o que está em aberto", () => {
    const resumo = summarizeWeek(
      [
        { stage: "done", dueDate: null, stageChangedOn: "2026-12-01" },
        { stage: "done", dueDate: null, stageChangedOn: "2026-11-20" },
        { stage: "todo", dueDate: "2026-11-25", stageChangedOn: null },
        { stage: "doing", dueDate: "2026-12-20", stageChangedOn: null },
      ],
      [
        { status: "aberta", prazo: "2026-11-25", createdOn: "2026-11-30" },
        { status: "em_tratamento", prazo: "2026-12-20", createdOn: "2026-11-10" },
        { status: "encerrada", prazo: "2026-11-25", createdOn: "2026-12-01" },
        { status: "cancelada", prazo: "2026-11-25", createdOn: "2026-11-01" },
      ],
      HOJE
    );
    assert.deepEqual(resumo, { inicio: "2026-11-30", concluidas: 1, atrasadas: 1, omsRegistradas: 2, omsAbertas: 2, omsVencidas: 1 });
  });

  it("gera um aviso único por gestor e semana", () => {
    const notices = buildWeeklySummaryNotices({ inicio: "2026-11-30", concluidas: 5, atrasadas: 2, omsRegistradas: 1, omsAbertas: 4, omsVencidas: 1 }, [1, 9]);
    assert.equal(notices.length, 2);
    assert.equal(notices[0].chave, "resumo-semanal:2026-11-30");
    assert.equal(notices[0].unica, true);
    assert.match(notices[0].texto, /Tarefas concluídas: 5/);
    assert.match(notices[0].titulo, /30\/11\/2026/);
  });
});

describe("avisos do relatório semanal por e-mail", () => {
  it("avisa a falha a cada gestor e depois o reenvio, no mesmo aviso", () => {
    const falha = buildWeeklyReportFailureNotices("2026-12-11", "SMTP fora do ar.", [1, 2]);
    assert.equal(falha.length, 2);
    assert.match(falha[0].texto, /sexta-feira, 11\/12\/2026, não foi enviado: SMTP fora do ar\./);
    assert.match(falha[0].texto, /todos os dias, às 8h/);
    assert.equal(falha[0].unica, undefined); // updated while unread, not repeated each day
    const ok = buildWeeklyReportRecoveredNotices("2026-12-11", [1]);
    assert.equal(ok[0].chave, falha[0].chave);
    assert.equal(buildWeeklyReportFailureNotices("2026-12-11", "x", []).length, 0);
  });
});

describe("avisos de novidades do sistema", () => {
  const versao = (data: string | null, itens: string[] = ["Mudança A", "Mudança B"], naoLancado = false) => ({
    data,
    naoLancado,
    secoes: [{ titulo: "Adicionado", itens }],
  });

  it("avisa cada versão publicada, uma vez, com a data e as primeiras mudanças", () => {
    const [aviso] = buildNovidadeNotices(7, [versao("2026-12-05", ["Um", "Dois", "Três", "Quatro"])]);
    assert.equal(aviso.usuarioId, 7);
    assert.equal(aviso.tipo, "novidade");
    assert.equal(aviso.titulo, "Novidades de 05/12/2026");
    const comNome = buildNovidadeNotices(7, [{ ...versao("2026-12-05"), nome: "Versão Azul" }]);
    assert.equal(comNome[0].titulo, "Nova versão: Versão Azul");
    assert.equal(aviso.texto, "Há 4 novidades nesta atualização. Toque para ver.");
    assert.equal(aviso.link, "/dashboard/novidades");
    assert.equal(aviso.chave, "novidade:2026-12-05");
    assert.equal(aviso.unica, true);
  });

  it("não avisa o que ainda não foi publicado nem versões anteriores ao início", () => {
    const drafts = buildNovidadeNotices(1, [
      versao(null, ["Em obras"], true),
      versao("2026-11-26"),
      versao(NOVIDADES_A_PARTIR, ["Primeira"]),
    ]);
    assert.deepEqual(drafts.map((d) => d.chave), [`novidade:${NOVIDADES_A_PARTIR}`]);
  });

  it("sem versões, nada a avisar", () => {
    assert.deepEqual(buildNovidadeNotices(1, []), []);
  });
});

