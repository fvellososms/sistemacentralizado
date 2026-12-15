import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { MAX_ITEMS_PER_PERSON, buildWeeklyReportEmail, buildWeeklyReportFailureEmail, countLate, reportFileName, reportSubject } from "./email.ts";
import { brtMoment, buildWeeklyReport, type ReportData } from "./report.ts";

const FRIDAY = brtMoment("2026-12-11", "08:10:00");
const task = (title: string, collaborator: string, dueDate: string) => ({ title, collaborator, stage: "todo", dueDate, createdAt: "2026-11-01T12:00:00Z", doneAt: null });

describe("Weekly e-mail", () => {
  it("says it plainly when nothing is late", () => {
    const report = buildWeeklyReport({ tasks: [task("Em dia", "Ana", "2026-12-20")], oms: [], eso: [] }, FRIDAY);
    const mail = buildWeeklyReportEmail(report, " fabio@exemplo.com ");
    assert.equal(mail.to, "fabio@exemplo.com");
    assert.equal(mail.subject, "Entregas em dia (sexta, 11/12/2026)");
    assert.match(mail.text, /Nenhum colaborador está com entregas atrasadas/);
    assert.match(mail.text, /0 tarefas do quadro estão atrasadas/);
    assert.match(mail.text, /às 8h10:/);
    assert.equal(reportFileName(report), "RSE-20261211.pdf");
  });

  it("counts every kind of delivery, names people and tasks, and handles singular and plural", () => {
    const data: ReportData = {
      tasks: [task("DDS Semanal", "Alberto Martins", "2026-12-10"), task("LTCAT", "Alberto Martins", "2026-12-09"), task("Laudo", "Fábio Velloso", "2026-12-10")],
      oms: [{ title: "Guarda-corpo", responsible: "Alberto Martins", status: "aberta", prazo: "2026-12-10", createdAt: "2026-11-20T12:00:00Z", closedAt: null }],
      eso: [],
    };
    const report = buildWeeklyReport(data, FRIDAY);
    assert.deepEqual(countLate(report), { tasks: 3, oms: 1, eso: 0 });
    const mail = buildWeeklyReportEmail(report, "f@x.com");
    assert.equal(mail.subject, "Entregas atrasadas: 3 tarefas do quadro, 1 OM, 0 eventos ESO (sexta, 11/12/2026)");
    assert.match(mail.text, /• 1 OM está com prazo vencido/);
    assert.match(mail.text, /2 colaboradores têm entregas atrasadas\./);
    assert.match(mail.text, /Alberto Martins \(2 tarefas do quadro, 1 OM\)/);
    assert.match(mail.text, /• LTCAT: prazo 09\/12, 2 dias de atraso/);
    assert.match(mail.text, /• OM: Guarda-corpo: prazo 10\/12, 1 dia de atraso/);
    assert.match(mail.text, /Fábio Velloso \(1 tarefa do quadro\)/);
    assert.ok(mail.text.indexOf("LTCAT") < mail.text.indexOf("DDS Semanal")); // the oldest first
    assert.equal(reportSubject(report), mail.subject);
  });

  it("limits the list of one person and escapes the HTML", () => {
    const many = Array.from({ length: MAX_ITEMS_PER_PERSON + 3 }, (_, i) => task(`T${i}`, "Ana", "2026-12-01"));
    const mail = buildWeeklyReportEmail(buildWeeklyReport({ tasks: [...many, task("<b>x</b>", "Bia", "2026-12-02")], oms: [], eso: [] }, FRIDAY), "f@x.com");
    assert.match(mail.text, /e mais 3 itens/);
    assert.ok(!mail.html.includes("<b>x</b>"));
    assert.match(mail.html, /&lt;b&gt;x&lt;\/b&gt;/);
  });
});

describe("Weekly e-mail: resend and failure alert", () => {
  const report = buildWeeklyReport({ tasks: [task("Atrasada", "Ana", "2026-12-01")], oms: [], eso: [] }, brtMoment("2026-12-11", "08:00:00"));

  it("explains a late resend at the top and in the subject", () => {
    const mail = buildWeeklyReportEmail(report, "f@x.com", { resend: true });
    assert.match(mail.subject, /^Reenvio: Entregas atrasadas/);
    assert.match(mail.text, /Este é o relatório de sexta, 11\/12\/2026\. Ele não pôde ser enviado naquele dia/);
    assert.ok(mail.text.indexOf("Este é o relatório") < mail.text.indexOf("Situação das entregas"));
    assert.ok(!buildWeeklyReportEmail(report, "f@x.com").text.includes("Este é o relatório"));
  });

  it("builds the failure alert with the reason", () => {
    const mail = buildWeeklyReportFailureEmail("2026-12-11", "Falha no servidor de e-mail <SMTP>.", " adm@x.com ");
    assert.equal(mail.to, "adm@x.com");
    assert.equal(mail.subject, "Relatório semanal não enviado (sexta, 11/12/2026)");
    assert.match(mail.text, /Motivo: Falha no servidor de e-mail <SMTP>\./);
    assert.ok(mail.html.includes("&lt;SMTP&gt;"));
  });
});
