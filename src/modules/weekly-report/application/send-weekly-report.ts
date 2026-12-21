import { listAuditLogs, recordAudit } from "@/modules/audit/server";
import { buildWeeklyReportFailureNotices, buildWeeklyReportRecoveredNotices } from "@/modules/notifications";
import { notify } from "@/modules/notifications/server";
import { defaultNaoConformidadeRepository } from "@/modules/quality/server";
import { MAIN_ADMIN_EMAIL, listManagerIds } from "@/modules/users/server";
import { defaultTaskRepository, listActivities } from "@/modules/workspace/server";
import { defaultMailer, type Mailer } from "@/shared/email/mailer";
import { withDatabase } from "@/shared/errors/with-database";
import { reportRecipientName } from "@/config/installation";
import { buildWeeklyReportEmail, buildWeeklyReportFailureEmail, countLate, reportFileName } from "../domain/email";
import { brtDate, brtMoment, buildWeeklyReport, type ReportData } from "../domain/report";
import { decideDispatch } from "../domain/schedule";
import { renderWeeklyReportPdf } from "../infrastructure/render-pdf";

export type WeeklyReportResult =
  | { sent: true; to: string; late: number; friday: string; resent: boolean }
  | { sent: false; reason: string; friday?: string; failed?: boolean };

/** Everything the report is calculated from. The records are only read. */
async function loadData(): Promise<ReportData> {
  const [tasks, oms, activities] = await withDatabase(() =>
    Promise.all([defaultTaskRepository.findMany(), defaultNaoConformidadeRepository.findMany(), listActivities()])
  );
  return {
    tasks: tasks.map((t) => ({
      title: t.title, collaborator: t.collaborator, stage: t.stage, dueDate: t.dueDate, createdAt: t.createdAt,
      doneAt: t.stage === "done" ? t.stageChangedAt : null,
    })),
    oms: oms.map((o) => ({
      title: o.titulo, responsible: o.responsavelNome, status: o.status, prazo: o.prazo, createdAt: o.createdAt.toISOString(),
      closedAt: (o.encerradaEm ?? (o.status === "resolvida" ? o.resolvidaEm : null))?.toISOString() ?? null,
    })),
    eso: activities
      .filter((a) => a.source === "eso")
      .map((a) => ({ collaborator: a.collaborator, title: `${a.category}${a.eventCode ? ` (${a.eventCode})` : ""}`, status: a.status, occurredOn: a.occurredOn })),
  };
}

const sentence = (text: string) => (/[.!?]$/.test(text) ? text : `${text}.`);

/** Builds and sends one report. Throws nothing: the outcome comes back as a reason. */
async function deliver(
  { asOf, resend, mailer }: { asOf: Date; resend: boolean; mailer: Mailer }
): Promise<{ ok: true; to: string; late: number; subject: string } | { ok: false; reason: string }> {
  const to = (process.env.RELATORIO_SEMANAL_EMAIL ?? "").trim();
  const siteUrl = (process.env.SITE_URL ?? "").trim();
  if (!to) return { ok: false, reason: "o destinatário não está configurado (RELATORIO_SEMANAL_EMAIL)." };
  if (!siteUrl) return { ok: false, reason: "o endereço do site não está configurado (SITE_URL)." };
  try {
    const report = buildWeeklyReport(await loadData(), asOf);
    const pdf = await renderWeeklyReportPdf(report, siteUrl);
    const message = buildWeeklyReportEmail(report, to, { resend, recipientName: reportRecipientName() });
    message.attachments.push({ filename: reportFileName(report), contentType: "application/pdf", base64: pdf.toString("base64") });
    const result = await mailer.send(message);
    if (!result.sent) return { ok: false, reason: result.reason };
    const counts = countLate(report);
    return { ok: true, to, late: counts.tasks + counts.oms + counts.eso, subject: `${message.subject} · ${counts.tasks} tarefas, ${counts.oms} OMs e ${counts.eso} eventos ESO em atraso` };
  } catch (error) {
    console.error("Falha ao montar ou enviar o relatório semanal da equipe:", error);
    return { ok: false, reason: "erro ao montar o relatório; veja o registro do servidor." };
  }
}

/** A failure is never silent: it goes to the history, to the bell of every manager and, once, to the administrator's e-mail. */
async function reportFailure(friday: string, reason: string, firstFailure: boolean, mailer: Mailer): Promise<void> {
  const text = sentence(reason);
  console.error(`Relatório semanal de ${friday} não enviado: ${text}`);
  await recordAudit({ action: "weekly_report_failed", entity: "report", entityId: friday, details: text });
  try {
    await notify(buildWeeklyReportFailureNotices(friday, text, await listManagerIds()));
  } catch (error) {
    console.error("Falha ao avisar os gestores sobre o relatório semanal:", error);
  }
  if (firstFailure) {
    try {
      const to = process.env.NC_VERIFICACAO_EMAIL || MAIN_ADMIN_EMAIL;
      const alert = to ? await mailer.send(buildWeeklyReportFailureEmail(friday, text, to)) : { sent: false as const, reason: "NC_VERIFICACAO_EMAIL não configurado." };
      if (!alert.sent) console.error("O alerta de falha do relatório semanal também não pôde ser enviado:", alert.reason);
    } catch (error) {
      console.error("Falha ao enviar o alerta do relatório semanal:", error);
    }
  }
}

/**
 * Friday report to the manager: e-mail with the late deliveries and the weekly PDF attached. The daily job calls it
 * every day. On Friday it sends; if that fails it is recorded, announced, and tried again each day until the next
 * Friday (the resent e-mail says it is late). Never throws. `force` sends right now, with today's data, ignoring
 * the schedule and the records (manual use).
 */
export async function sendWeeklyTeamReport(options: { now?: Date; force?: boolean; mailer?: Mailer } = {}): Promise<WeeklyReportResult> {
  const now = options.now ?? new Date();
  const mailer = options.mailer ?? defaultMailer;
  const today = brtDate(now);

  if (options.force) {
    const result = await deliver({ asOf: now, resend: false, mailer });
    return result.ok ? { sent: true, to: result.to, late: result.late, friday: today, resent: false } : { sent: false, reason: result.reason, friday: today };
  }

  let entries;
  try {
    entries = await listAuditLogs(500, ["weekly_report_sent", "weekly_report_failed"]);
  } catch (error) {
    console.error("Não foi possível consultar os envios do relatório semanal:", error);
    return { sent: false, reason: "O banco de dados não respondeu; nova tentativa amanhã." };
  }
  const days = (action: string) => entries.filter((e) => e.action === action && e.entityId).map((e) => e.entityId as string);
  const decision = decideDispatch({ today, sent: days("weekly_report_sent"), failed: days("weekly_report_failed") });
  if (decision.action === "skip") return { sent: false, reason: decision.reason, friday: decision.friday };

  const { friday, late } = decision;
  const failedBefore = days("weekly_report_failed").includes(friday);
  // always as of that Friday at 8h, so a resend shows the same report that should have gone out
  const result = await deliver({ asOf: brtMoment(friday, "08:00:00"), resend: late, mailer });
  if (!result.ok) {
    await reportFailure(friday, result.reason, !failedBefore, mailer);
    return { sent: false, reason: sentence(result.reason), friday, failed: true };
  }

  await recordAudit({ action: "weekly_report_sent", entity: "report", entityId: friday, details: result.subject });
  if (late || failedBefore) {
    try {
      await notify(buildWeeklyReportRecoveredNotices(friday, await listManagerIds()));
    } catch (error) {
      console.error("Falha ao avisar o reenvio do relatório semanal:", error);
    }
  }
  return { sent: true, to: result.to, late: result.late, friday, resent: late };
}

export interface WeeklyReportStatus {
  recipient: string | null;
  sender: string | null;
  siteConfigured: boolean;
  lastSent: { friday: string; at: string } | null;
  lastFailed: { friday: string; at: string; reason: string } | null;
}

/** What the administrator needs to check the weekly report: where it goes and how the last attempts ended. */
export async function weeklyReportStatus(): Promise<WeeklyReportStatus> {
  const entries = await listAuditLogs(500, ["weekly_report_sent", "weekly_report_failed"]);
  const latest = (action: string) => entries.find((e) => e.action === action && e.entityId) ?? null;
  const sent = latest("weekly_report_sent");
  const failed = latest("weekly_report_failed");
  return {
    recipient: process.env.RELATORIO_SEMANAL_EMAIL?.trim() || null,
    sender: process.env.SMTP_HOST && process.env.SMTP_FROM ? process.env.SMTP_FROM : null,
    siteConfigured: Boolean(process.env.SITE_URL?.trim()),
    lastSent: sent ? { friday: sent.entityId!, at: sent.createdAt.toISOString() } : null,
    lastFailed: failed ? { friday: failed.entityId!, at: failed.createdAt.toISOString(), reason: failed.details ?? "" } : null,
  };
}

/** Sends the report now, with today's data, to the configured address. It does not count as the Friday report. */
export async function sendWeeklyReportNow(actor: { id: number; name: string }): Promise<WeeklyReportResult> {
  const result = await sendWeeklyTeamReport({ force: true });
  await recordAudit({
    actorId: actor.id,
    actorName: actor.name,
    action: "weekly_report_manual",
    entity: "report",
    details: result.sent ? `Enviado para ${result.to}.` : `Não enviado: ${result.reason}`,
  });
  return result;
}
