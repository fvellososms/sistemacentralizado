/**
 * Pure rules over audit entries: filters, security indicators and CSV export.
 */

import { AUDIT_ENTITIES, auditActionLabel, type AuditEntity } from "./actions.ts";

export interface AuditLogView {
  id: number;
  actorId?: number | null;
  actorName: string | null;
  action: string;
  entity: string;
  entityId: string | null;
  details: string | null;
  ip: string | null;
  createdAt: string; // ISO timestamp
}

export interface AuditFilter {
  actor?: string; // exact actor name; "" = everyone
  action?: string; // action key; "" = all
  from?: string; // YYYY-MM-DD, inclusive (São Paulo date)
  to?: string; // YYYY-MM-DD, inclusive
  query?: string;
}

const TIME_ZONE = "America/Sao_Paulo";

const partsFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  hourCycle: "h23",
});

/** Local (São Paulo) date `YYYY-MM-DD` and hour `0-23` of an ISO timestamp. */
export function localDateHour(iso: string): { date: string; hour: number } {
  const p = Object.fromEntries(partsFormatter.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour) };
}

const normalize = (s: string) => s.toLocaleLowerCase("pt-BR");

export function distinctActors(logs: AuditLogView[]): string[] {
  return [...new Set(logs.map((l) => l.actorName).filter((n): n is string => !!n))].sort((a, b) => a.localeCompare(b, "pt-BR"));
}

export function filterAuditLogs(logs: AuditLogView[], f: AuditFilter): AuditLogView[] {
  const q = f.query?.trim() ? normalize(f.query.trim()) : "";
  return logs.filter((l) => {
    if (f.actor && l.actorName !== f.actor) return false;
    if (f.action && l.action !== f.action) return false;
    if (f.from || f.to) {
      const { date } = localDateHour(l.createdAt);
      if (f.from && date < f.from) return false;
      if (f.to && date > f.to) return false;
    }
    if (q && !normalize(`${l.actorName} ${auditActionLabel(l.action)} ${l.details} ${l.ip ?? ""}`).includes(q)) return false;
    return true;
  });
}

/** Logins outside 06:00–22:00 (São Paulo time) count as off-hours. */
export const OFF_HOURS = { start: 6, end: 22 } as const;
export const isOffHours = (hour: number) => hour < OFF_HOURS.start || hour >= OFF_HOURS.end;

export interface SecurityAlert {
  log: AuditLogView;
  reasons: ("off_hours" | "new_ip")[];
}

export interface SecuritySummary {
  loginsToday: number;
  logins7d: number;
  locks7d: number;
  offHours7d: number;
  newIps7d: number;
  perDay: { date: string; count: number }[]; // oldest first, `days` entries
  alerts: SecurityAlert[]; // newest first, last 7 days
}

function shiftDate(date: string, days: number): string {
  return new Date(Date.parse(`${date}T12:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

/**
 * Indicators from the loaded entries. `today` is the São Paulo date.
 * A login is a "new IP" only when that user already had logins from other addresses.
 */
export function securitySummary(logs: AuditLogView[], today: string, days = 14): SecuritySummary {
  const logins = logs.filter((l) => l.action === "login_success").sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id - b.id);
  const seen = new Map<string, Set<string>>();
  const newIp = new Set<number>();
  for (const l of logins) {
    const key = String(l.actorId ?? l.actorName ?? "");
    const ips = seen.get(key) ?? new Set<string>();
    if (l.ip && ips.size > 0 && !ips.has(l.ip)) newIp.add(l.id);
    if (l.ip) ips.add(l.ip);
    seen.set(key, ips);
  }

  const weekStart = shiftDate(today, -6);
  const perDay = Array.from({ length: days }, (_, i) => ({ date: shiftDate(today, i - days + 1), count: 0 }));
  const byDate = new Map(perDay.map((d) => [d.date, d]));
  let loginsToday = 0, logins7d = 0, offHours7d = 0, newIps7d = 0;
  const alerts: SecurityAlert[] = [];

  for (const l of logins) {
    const { date, hour } = localDateHour(l.createdAt);
    const day = byDate.get(date);
    if (day) day.count++;
    if (date === today) loginsToday++;
    if (date < weekStart || date > today) continue;
    logins7d++;
    const reasons: SecurityAlert["reasons"] = [];
    if (isOffHours(hour)) { offHours7d++; reasons.push("off_hours"); }
    if (newIp.has(l.id)) { newIps7d++; reasons.push("new_ip"); }
    if (reasons.length) alerts.push({ log: l, reasons });
  }

  const locks7d = logs.filter((l) => {
    if (l.action !== "login_locked") return false;
    const { date } = localDateHour(l.createdAt);
    return date >= weekStart && date <= today;
  }).length;

  return { loginsToday, logins7d, locks7d, offHours7d, newIps7d, perDay, alerts: alerts.reverse() };
}

/** Neutralizes spreadsheet formulas ("=", "+", "-", "@") and quotes the value when needed. */
function csvCell(value: unknown): string {
  let s = value == null ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** CSV for Excel in pt-BR: `;` separator, CRLF, UTF-8 BOM. */
export function auditLogsToCsv(logs: AuditLogView[]): string {
  const head = ["Data", "Quem", "Ação", "Registro", "Detalhes", "IP"];
  const rows = logs.map((l) => {
    const when = new Date(l.createdAt);
    const stamp = new Intl.DateTimeFormat("pt-BR", { timeZone: TIME_ZONE, dateStyle: "short", timeStyle: "medium" }).format(when);
    const record = `${AUDIT_ENTITIES[l.entity as AuditEntity] ?? l.entity}${l.entityId ? ` #${l.entityId}` : ""}`;
    return [stamp, l.actorName ?? "Sistema", auditActionLabel(l.action), record, l.details ?? "", l.ip ?? ""];
  });
  return "﻿" + [head, ...rows].map((r) => r.map(csvCell).join(";")).join("\r\n");
}
