const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** A real calendar date written as YYYY-MM-DD ("2026-02-30" is not one, although Date.parse rolls it over). */
export function isIsoDate(value: unknown): value is string {
  if (typeof value !== "string" || !DATE_RE.test(value)) return false;
  const d = new Date(`${value}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/** "2026-10-20" → "20/10/2026". Pure string work, no timezone. */
export const brDate = (iso: string): string => iso.split("-").reverse().join("/");

/** Adds whole days to a YYYY-MM-DD date. Works at noon UTC, so no daylight-saving or timezone shift can move the day. */
export function addDaysIso(iso: string, days: number): string {
  return new Date(Date.parse(`${iso}T12:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}
