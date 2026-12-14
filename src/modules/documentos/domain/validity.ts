export const VALIDITY = { vigente: "Vigente", a_vencer: "A vencer", vencido: "Vencido" } as const;

export type Validity = keyof typeof VALIDITY;

export const DEFAULT_ALERT_DAYS = 30;

export function addDays(isoDate: string, days: number): string {
  return new Date(Date.parse(`${isoDate}T12:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

/** Dates are YYYY-MM-DD. A document without an expiry date never expires; the expiry day itself is still valid. */
export function validityOf(expiresOn: string | null, today: string, alertDays = DEFAULT_ALERT_DAYS): Validity {
  if (!expiresOn) return "vigente";
  if (expiresOn < today) return "vencido";
  return expiresOn <= addDays(today, alertDays) ? "a_vencer" : "vigente";
}
