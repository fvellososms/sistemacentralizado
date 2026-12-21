import { addDaysIso as addDays } from "../../../shared/dates/iso-date.ts";
/**
 * When the weekly report is sent (pure). The job runs every day; this decides what it does.
 * The report belongs to a Friday. If that Friday's report was not sent, the job tries again each day until the
 * next Friday, when the new report takes over.
 */


/** The most recent Friday up to `today` (today itself, when it is a Friday). */
export function lastFriday(today: string): string {
  const weekday = new Date(`${today}T12:00:00Z`).getUTCDay(); // 0 = Sunday
  return addDays(today, -((weekday + 2) % 7));
}

export type Dispatch =
  | { action: "send"; friday: string; late: boolean }
  | { action: "skip"; friday: string; reason: string };

/**
 * `sent` and `failed` are the Fridays already recorded. Without any record the system has never run a report,
 * so it waits for the first Friday instead of sending an old one the day it is turned on.
 */
export function decideDispatch(input: { today: string; sent: readonly string[]; failed: readonly string[] }): Dispatch {
  const friday = lastFriday(input.today);
  if (input.sent.includes(friday)) return { action: "skip", friday, reason: "O relatório desta semana já foi enviado." };
  if (input.today === friday) return { action: "send", friday, late: false };
  if (input.sent.length + input.failed.length === 0) return { action: "skip", friday, reason: "Aguardando a primeira sexta-feira." };
  return { action: "send", friday, late: true };
}
