/**
 * The most recent attempt to send the weekly report, whether it came from the daily job or from "Enviar agora"
 * (pure). The panel shows this, so a manual attempt is never hidden behind an older automatic failure.
 */

export interface AttemptEntry {
  action: string; // weekly_report_sent, weekly_report_failed or weekly_report_manual
  createdAt: string; // ISO
  details: string | null;
}

export interface Attempt {
  at: string;
  manual: boolean;
  ok: boolean;
  detail: string;
}

export function lastAttempt(entries: readonly AttemptEntry[]): Attempt | null {
  let latest: AttemptEntry | null = null;
  for (const e of entries) {
    if (!["weekly_report_sent", "weekly_report_failed", "weekly_report_manual"].includes(e.action)) continue;
    if (!latest || Date.parse(e.createdAt) > Date.parse(latest.createdAt)) latest = e;
  }
  if (!latest) return null;
  const ok = latest.action === "weekly_report_sent" || (latest.action === "weekly_report_manual" && (latest.details ?? "").startsWith("Enviado"));
  return {
    at: latest.createdAt,
    manual: latest.action === "weekly_report_manual",
    ok,
    detail: latest.details ?? "",
  };
}
