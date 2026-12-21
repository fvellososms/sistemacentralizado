/** The Friday e-mail to the manager (pure): how many deliveries are late, who is late and with what. */

import type { EmailMessage } from "@/modules/quality/domain/nc-notification";
import { brand, installation } from "../../../config/installation.ts";
import { brtDate, type LateItem, type PersonRow, type WeeklyReport } from "./report.ts";

/** Items listed for each person; the rest is summarized, so the e-mail stays short. */
export const MAX_ITEMS_PER_PERSON = 10;

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const verb = (n: number, one: string, many: string) => (n === 1 ? one : many);
const dm = (iso: string) => iso.split("-").reverse().slice(0, 2).join("/");
const dmy = (iso: string) => iso.split("-").reverse().join("/");
const escapeHtml = (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

const tasksText = (n: number) => plural(n, "tarefa do quadro", "tarefas do quadro");
const omsText = (n: number) => plural(n, "OM", "OMs");
const esoText = (n: number) => plural(n, "evento ESO", "eventos ESO");

export interface Counts {
  tasks: number;
  oms: number;
  eso: number;
}

export const countLate = (report: WeeklyReport): Counts => ({
  tasks: report.people.reduce((n, p) => n + p.lateTasks.length, 0),
  oms: report.people.reduce((n, p) => n + p.lateOms.length, 0),
  eso: report.people.reduce((n, p) => n + p.lateEso.length, 0),
});

export const reportFileName = (report: WeeklyReport) => `RSE-${report.window.endDate.replaceAll("-", "")}.pdf`;

function whenText(report: WeeklyReport): { day: string; weekday: string; time: string } {
  const asOf = report.window.end;
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "long", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(asOf).map((p) => [p.type, p.value])
  );
  const minutes = parts.minute === "00" ? "" : parts.minute;
  return { day: dmy(brtDate(asOf)), weekday: String(parts.weekday).split("-")[0], time: `${Number(parts.hour)}h${minutes}` };
}

export function reportSubject(report: WeeklyReport, resend = false): string {
  const { tasks, oms, eso } = countLate(report);
  const { day, weekday } = whenText(report);
  const prefix = resend ? "Reenvio: " : "";
  if (tasks + oms + eso === 0) return `${prefix}Entregas em dia (${weekday}, ${day})`;
  return `${prefix}Entregas atrasadas: ${tasksText(tasks)}, ${omsText(oms)}, ${esoText(eso)} (${weekday}, ${day})`;
}

interface Line {
  label: string;
  item: LateItem;
}

function linesOf(person: PersonRow): Line[] {
  return [
    ...person.lateTasks.map((item) => ({ label: "", item })),
    ...person.lateOms.map((item) => ({ label: "OM: ", item })),
    ...person.lateEso.map((item) => ({ label: "ESO: ", item })),
  ];
}

const lineText = ({ label, item }: Line) => `${label}${item.title}: prazo ${dm(item.deadline)}, ${plural(item.days, "dia", "dias")} de atraso`;

function personTitle(person: PersonRow): string {
  const parts = [
    person.lateTasks.length ? tasksText(person.lateTasks.length) : "",
    person.lateOms.length ? omsText(person.lateOms.length) : "",
    person.lateEso.length ? esoText(person.lateEso.length) : "",
  ].filter(Boolean);
  return `${person.name} (${parts.join(", ")})`;
}

/** Shown at the top of a report that could not go out on its Friday. */
export function resendNote(report: WeeklyReport): string {
  const { day, weekday } = whenText(report);
  return `Este é o relatório de ${weekday}, ${day}. Ele não pôde ser enviado naquele dia e está sendo enviado agora; a situação das tarefas pode ter mudado desde então.`;
}

/** "Prezado Fábio," (or "Prezado(a)," when the installation has no name to address). */
export const greeting = (name: string) => (name ? `Prezado ${name},` : "Prezado(a),");

export function buildWeeklyReportEmail(report: WeeklyReport, to: string, options: { resend?: boolean; recipientName?: string } = {}): EmailMessage {
  const recipient = greeting(options.recipientName ?? installation.reportRecipientName);
  const counts = countLate(report);
  const late = report.people.filter((p) => linesOf(p).length > 0);
  const { day, time } = whenText(report);

  const summary = [
    `${tasksText(counts.tasks)} ${verb(counts.tasks, "está", "estão")} atrasada${counts.tasks === 1 ? "" : "s"}`,
    `${omsText(counts.oms)} ${verb(counts.oms, "está", "estão")} com prazo vencido`,
    `${esoText(counts.eso)} ${verb(counts.eso, "está", "estão")} em atraso`,
  ];
  const who = late.length === 0
    ? "Nenhum colaborador está com entregas atrasadas."
    : `${plural(late.length, "colaborador tem", "colaboradores têm")} entregas atrasadas.`;

  const blocks = late.map((person) => {
    const lines = linesOf(person);
    const shown = lines.slice(0, MAX_ITEMS_PER_PERSON).map(lineText);
    if (lines.length > shown.length) shown.push(`e mais ${plural(lines.length - shown.length, "item", "itens")}`);
    return { title: personTitle(person), lines: shown };
  });

  const intro = `Situação das entregas em ${day}, às ${time}:`;
  const closing = "Segue em anexo o relatório semanal da equipe, em PDF.";
  const note = options.resend ? resendNote(report) : null;
  const text = [
    recipient,
    ...(note ? [note] : []),
    intro,
    summary.map((s) => `• ${s}`).join("\n"),
    who,
    ...blocks.map((b) => [b.title, ...b.lines.map((l) => `• ${l}`)].join("\n")),
    closing,
    `Atenciosamente,\n${brand.name}`,
  ].join("\n\n");

  const html = `<!doctype html>
<html lang="pt-BR"><body style="margin:0;padding:24px;background:#f8fafc;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.55;color:#0f172a">
<div style="max-width:640px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:8px;padding:28px">
<p style="margin:0 0 16px;font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:#64748b">Resumo semanal de entregas · ${escapeHtml(brand.name)}</p>
<p>${escapeHtml(recipient)}</p>
${note ? `<p style="background:#fffbeb;border:1px solid #fde68a;border-radius:6px;padding:10px 12px">${escapeHtml(note)}</p>` : ""}
<p>${escapeHtml(intro)}</p>
<ul>${summary.map((s) => `<li>${escapeHtml(s)}</li>`).join("")}</ul>
<p>${escapeHtml(who)}</p>
${blocks.map((b) => `<p style="margin-bottom:4px"><strong>${escapeHtml(b.title)}</strong></p><ul style="margin-top:0">${b.lines.map((l) => `<li>${escapeHtml(l)}</li>`).join("")}</ul>`).join("\n")}
<p>${escapeHtml(closing)}</p>
<p style="margin-top:24px">Atenciosamente,<br>${escapeHtml(brand.name)}</p>
</div></body></html>`;

  return { to: to.trim(), subject: reportSubject(report, options.resend), text, html, attachments: [] };
}

/** Alert to the administrator when the report could not be sent. It may itself fail if the e-mail service is what is down. */
export function buildWeeklyReportFailureEmail(friday: string, reason: string, to: string): EmailMessage {
  const day = dmy(friday);
  const text = [
    "Atenção,",
    `O relatório semanal da equipe de sexta-feira, ${day}, não foi enviado ao destinatário.`,
    `Motivo: ${reason}`,
    "O sistema tenta de novo todos os dias, às 8h, até a próxima sexta-feira, e o aviso também aparece no sino do sistema.",
    `Atenciosamente,\n${brand.name}`,
  ].join("\n\n");
  const html = `<!doctype html>
<html lang="pt-BR"><body style="margin:0;padding:24px;background:#f8fafc;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.55;color:#0f172a">
<div style="max-width:640px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:8px;padding:28px">
<p><strong>Atenção:</strong> o relatório semanal da equipe de sexta-feira, ${escapeHtml(day)}, não foi enviado ao destinatário.</p>
<p>Motivo: ${escapeHtml(reason)}</p>
<p>O sistema tenta de novo todos os dias, às 8h, até a próxima sexta-feira, e o aviso também aparece no sino do sistema.</p>
<p style="margin-top:24px">Atenciosamente,<br>${escapeHtml(brand.name)}</p>
</div></body></html>`;
  return { to: to.trim(), subject: `Relatório semanal não enviado (sexta, ${day})`, text, html, attachments: [] };
}
