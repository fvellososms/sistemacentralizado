/**
 * Cleans the filters of the APR list. They come from the address bar and the API, so anything can arrive:
 * what is not valid is ignored (an invalid date used to end in a database error).
 */

import { isIsoDate } from "../../../shared/dates/iso-date.ts";
import type { AprStatus, FiltrosApr } from "./types.ts";

export const APR_STATUSES: readonly AprStatus[] = ["rascunho", "aguardando_aprovacao", "aprovada", "reprovada"];
export const FILTER_TEXT_MAX = 200;

const text = (v: unknown): string | undefined => {
  if (typeof v !== "string") return undefined;
  const t = v.trim().slice(0, FILTER_TEXT_MAX);
  return t || undefined;
};

export function normalizeFiltros(raw: Record<string, unknown>): FiltrosApr {
  const obraId = Number(raw.obraId);
  return {
    obraId: Number.isSafeInteger(obraId) && obraId > 0 ? obraId : undefined,
    status: APR_STATUSES.includes(raw.status as AprStatus) ? (raw.status as AprStatus) : undefined,
    atividade: text(raw.atividade),
    de: isIsoDate(raw.de) ? raw.de : undefined,
    ate: isIsoDate(raw.ate) ? raw.ate : undefined,
    q: text(raw.q),
  };
}
